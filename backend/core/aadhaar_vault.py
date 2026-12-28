"""UIDAI-Style Tokenized Envelope-Encryption Vault (Aadhaar ADV + Chat Vault — Level-3 Hardened).

Security guarantees:
1. Exact UIDAI / mAadhaar Verhoeff Checksum with strict ASCII 0-9 enforcement
   (blocks superscript/Unicode digit crash attacks, leading 0/1, repeated digits, typos, transpositions).
2. Collision-Free Canonical JSON AAD (prevents '|' delimiter ambiguity/injection across user_id/inquiry_id).
3. Envelope Encryption (AWS KMS / HashiCorp Vault / UIDAI ADV pattern):
   - HKDF-SHA256 isolated domain subkeys + FAIL-CLOSED revoked-key check on BOTH encrypt AND decrypt.
   - Fresh random 256-bit DEK + 96-bit nonce per record; DEK wrapped by KEK with canonical JSON AAD.
   - Strict type, base64-size cap (anti-DoS), nonce length (12B), and wrapped-DEK length (48B) checks.
4. Zero Plaintext Aadhaar Storage & Safe API/DB Split:
   - Separate `db_record` (MongoDB only) vs `public_summary` (safe API response).
   - Versioned HMAC-SHA256 blind index (`v1:<hex>`) decoupled from JWT_SECRET rotation + constant-time verify.
"""

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, Tuple

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from config import get_settings


EXPECTED_ALG = "ENVELOPE-AES-256-GCM"
_NONCE_LEN = 12
_DEK_LEN = 32
_GCM_TAG_LEN = 16
_WRAPPED_DEK_LEN = _DEK_LEN + _GCM_TAG_LEN
_MAX_B64_CIPHERTEXT_CHARS = 65536  # Prevents 50MB memory-exhaustion DoS blobs

# Official Verhoeff dihedral group D5 tables (used by UIDAI for Aadhaar checksum)
_VERHOEFF_D = (
    (0, 1, 2, 3, 4, 5, 6, 7, 8, 9),
    (1, 2, 3, 4, 0, 6, 7, 8, 9, 5),
    (2, 3, 4, 0, 1, 7, 8, 9, 5, 6),
    (3, 4, 0, 1, 2, 8, 9, 5, 6, 7),
    (4, 0, 1, 2, 3, 9, 5, 6, 7, 8),
    (5, 9, 8, 7, 6, 0, 4, 3, 2, 1),
    (6, 5, 9, 8, 7, 1, 0, 4, 3, 2),
    (7, 6, 5, 9, 8, 2, 1, 0, 4, 3),
    (8, 7, 6, 5, 9, 3, 2, 1, 0, 4),
    (9, 8, 7, 6, 5, 4, 3, 2, 1, 0),
)

_VERHOEFF_P = (
    (0, 1, 2, 3, 4, 5, 6, 7, 8, 9),
    (1, 5, 7, 6, 2, 8, 3, 0, 9, 4),
    (5, 8, 0, 3, 7, 9, 6, 1, 4, 2),
    (8, 9, 1, 6, 0, 4, 3, 5, 2, 7),
    (9, 4, 5, 3, 1, 2, 6, 8, 7, 0),
    (4, 2, 8, 6, 5, 7, 3, 9, 0, 1),
    (2, 7, 9, 3, 8, 0, 6, 4, 1, 5),
    (7, 0, 4, 6, 9, 1, 3, 2, 5, 8),
)

_VERHOEFF_INV = (0, 4, 3, 2, 1, 5, 6, 7, 8, 9)


def _canonical_aad(domain: str, **fields: str) -> bytes:
    """Builds collision-free canonical JSON AAD bytes (immune to '|' delimiter injection)."""
    if not domain or not domain.strip():
        raise ValueError("AAD domain is mandatory")
    payload: Dict[str, str] = {"domain": domain}
    for k, v in fields.items():
        if not isinstance(v, str) or not v.strip():
            raise ValueError(f"AAD field '{k}' must be a non-empty string")
        payload[k] = v
    return json.dumps(payload, separators=(",", ":"), sort_keys=True, ensure_ascii=True).encode("utf-8")


def _derive_vault_subkey(domain_info: bytes, key_id: str, allow_revoked: bool = False) -> bytes:
    """Derives an isolated 256-bit subkey using HKDF-SHA256 from the key ring."""
    settings = get_settings()
    if not allow_revoked and key_id in settings.revoked_key_ids:
        raise ValueError(f"Vault key_id '{key_id}' is revoked")
    raw_secret = settings.qr_keys.get(key_id)
    if not raw_secret:
        raise ValueError(f"Vault key_id '{key_id}' not found in key ring")
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=32,
        salt=b"odop-bharat-vault-v1-salt",
        info=domain_info + b":" + key_id.encode("utf-8"),
    )
    return hkdf.derive(raw_secret.encode("utf-8"))


def _is_strict_ascii_digits(s: str) -> bool:
    return bool(s) and s.isascii() and s.isdigit()


def normalize_aadhaar(raw_aadhaar: str) -> str:
    """Strips ASCII spaces/hyphens only (capped length to prevent regex DoS)."""
    if not isinstance(raw_aadhaar, str) or len(raw_aadhaar) > 32:
        return ""
    return re.sub(r"[\s-]+", "", raw_aadhaar.strip())


def verify_verhoeff_checksum(digits: str) -> bool:
    """Returns True iff `digits` is strict ASCII 0-9 and passes Verhoeff checksum."""
    if not _is_strict_ascii_digits(digits):
        return False
    c = 0
    for idx, ch in enumerate(reversed(digits)):
        c = _VERHOEFF_D[c][_VERHOEFF_P[idx % 8][ord(ch) - 48]]
    return c == 0


def compute_verhoeff_check_digit(partial_11_digits: str) -> str:
    """Computes the 12th Verhoeff check digit for an 11-digit ASCII prefix."""
    if len(partial_11_digits) != 11 or not _is_strict_ascii_digits(partial_11_digits):
        raise ValueError("Expected exactly 11 ASCII numeric digits")
    c = 0
    for idx, ch in enumerate(reversed(partial_11_digits)):
        c = _VERHOEFF_D[c][_VERHOEFF_P[(idx + 1) % 8][ord(ch) - 48]]
    return str(_VERHOEFF_INV[c])


def validate_aadhaar_number(raw_aadhaar: str) -> Tuple[bool, str, str]:
    """Validates an Aadhaar number using UIDAI rules + exact Verhoeff checksum."""
    digits = normalize_aadhaar(raw_aadhaar)
    if len(digits) != 12 or not _is_strict_ascii_digits(digits):
        return False, "", "Aadhaar must be exactly 12 ASCII numeric digits (0-9)."
    if digits[0] in ("0", "1"):
        return False, "", "Invalid Aadhaar: UIDAI numbers never start with 0 or 1."
    if len(set(digits)) == 1:
        return False, "", "Invalid Aadhaar: repeated identical digits are not valid."
    if not verify_verhoeff_checksum(digits):
        return False, "", "Invalid Aadhaar checksum: failed UIDAI Verhoeff verification."
    return True, digits, "Valid UIDAI Verhoeff format"


def mask_aadhaar(digits: str) -> str:
    if len(digits) != 12 or not _is_strict_ascii_digits(digits):
        raise ValueError("Cannot mask invalid Aadhaar format")
    return f"XXXX-XXXX-{digits[-4:]}"


def compute_aadhaar_blind_index(digits: str) -> str:
    """Versioned deterministic HMAC-SHA256 blind index decoupled from JWT_SECRET rotation."""
    if len(digits) != 12 or not _is_strict_ascii_digits(digits):
        raise ValueError("Invalid Aadhaar digits for blind index")
    settings = get_settings()
    # Anchor blind-index key to stable root key in qr_keys (independent of JWT_SECRET rotations)
    root_key_id = sorted(settings.qr_keys.keys())[0]
    blind_key = _derive_vault_subkey(b"aadhaar-blind-index-v1", root_key_id, allow_revoked=True)
    digest = hmac.new(blind_key, digits.encode("ascii"), hashlib.sha256).hexdigest()
    return f"v1:{digest}"


def verify_blind_index_equal(idx_a: str, idx_b: str) -> bool:
    """Constant-time comparison for Aadhaar blind indexes."""
    return hmac.compare_digest(str(idx_a or ""), str(idx_b or ""))


def envelope_encrypt(payload: Dict[str, Any], aad_bytes: bytes) -> Dict[str, Any]:
    """Encrypts a dict using Envelope AES-256-GCM (fresh 256-bit DEK wrapped by HKDF KEK)."""
    if not isinstance(payload, dict):
        raise ValueError("Vault payload must be a JSON object")
    if not isinstance(aad_bytes, (bytes, bytearray)) or not aad_bytes:
        raise ValueError("aad_bytes is mandatory for authenticated encryption")

    settings = get_settings()
    key_id = settings.QR_ACTIVE_KEY_ID
    kek = _derive_vault_subkey(b"envelope-kek", key_id, allow_revoked=False)

    dek = os.urandom(_DEK_LEN)
    data_nonce = os.urandom(_NONCE_LEN)
    wrap_nonce = os.urandom(_NONCE_LEN)

    plaintext = json.dumps(payload, separators=(",", ":"), sort_keys=True, allow_nan=False).encode("utf-8")
    ciphertext = AESGCM(dek).encrypt(data_nonce, plaintext, bytes(aad_bytes))
    wrapped_dek = AESGCM(kek).encrypt(wrap_nonce, dek, bytes(aad_bytes))

    return {
        "alg": EXPECTED_ALG,
        "key_id": key_id,
        "data_nonce_b64": base64.b64encode(data_nonce).decode("ascii"),
        "ciphertext_b64": base64.b64encode(ciphertext).decode("ascii"),
        "wrap_nonce_b64": base64.b64encode(wrap_nonce).decode("ascii"),
        "wrapped_dek_b64": base64.b64encode(wrapped_dek).decode("ascii"),
        "encrypted_at": datetime.now(timezone.utc).isoformat(),
    }


def envelope_decrypt(
    vault_blob: Dict[str, Any],
    aad_bytes: bytes,
    allow_revoked: bool = False,
) -> Dict[str, Any]:
    """Decrypts an Envelope AES-256-GCM blob, failing closed on alg mismatch, revoked key, DoS sizes, or tamper."""
    if not isinstance(vault_blob, dict):
        raise ValueError("Invalid vault blob type")
    if vault_blob.get("alg") != EXPECTED_ALG:
        raise ValueError("Unsupported or tampered encryption algorithm")
    if not isinstance(aad_bytes, (bytes, bytearray)) or not aad_bytes:
        raise ValueError("aad_bytes is mandatory for decryption")

    key_id = vault_blob.get("key_id")
    if not isinstance(key_id, str) or not key_id.strip():
        raise ValueError("Missing or invalid key_id")

    for field in ("wrap_nonce_b64", "wrapped_dek_b64", "data_nonce_b64", "ciphertext_b64"):
        val = vault_blob.get(field)
        if not isinstance(val, str) or not val or len(val) > _MAX_B64_CIPHERTEXT_CHARS:
            raise ValueError(f"Invalid or oversized vault field: {field}")

    kek = _derive_vault_subkey(b"envelope-kek", key_id, allow_revoked=allow_revoked)

    wrap_nonce = base64.b64decode(vault_blob["wrap_nonce_b64"], validate=True)
    wrapped_dek = base64.b64decode(vault_blob["wrapped_dek_b64"], validate=True)
    data_nonce = base64.b64decode(vault_blob["data_nonce_b64"], validate=True)
    ciphertext = base64.b64decode(vault_blob["ciphertext_b64"], validate=True)

    if len(wrap_nonce) != _NONCE_LEN or len(data_nonce) != _NONCE_LEN:
        raise ValueError("Invalid AES-GCM nonce length")
    if len(wrapped_dek) != _WRAPPED_DEK_LEN or len(ciphertext) <= _GCM_TAG_LEN:
        raise ValueError("Invalid AES-GCM ciphertext or wrapped DEK length")

    dek = AESGCM(kek).decrypt(wrap_nonce, wrapped_dek, bytes(aad_bytes))
    plaintext = AESGCM(dek).decrypt(data_nonce, ciphertext, bytes(aad_bytes))
    decoded = json.loads(plaintext.decode("utf-8"))
    if not isinstance(decoded, dict):
        raise ValueError("Decrypted vault payload must be a JSON object")
    return decoded


def seal_aadhaar_to_vault(raw_aadhaar: str, user_id: str, consent_given: bool) -> Dict[str, Any]:
    """Validates and seals Aadhaar into separate `db_record` (MongoDB) and `public_summary` (API)."""
    if consent_given is not True:
        raise ValueError("Explicit user consent is legally required for Aadhaar verification.")
    if not isinstance(user_id, str) or not user_id.strip():
        raise ValueError("user_id is required to bind vault AAD context.")

    is_valid, digits, reason = validate_aadhaar_number(raw_aadhaar)
    if not is_valid:
        raise ValueError(reason)

    vault_ref_id = f"adv_{secrets.token_hex(12)}"
    aad = _canonical_aad("aadhaar_vault", user_id=user_id, vault_ref_id=vault_ref_id)
    encrypted_blob = envelope_encrypt(
        {
            "aadhaar_number": digits,
            "user_id": user_id,
            "consent_given": True,
            "verified_method": "verhoeff_checksum_and_adv_vault",
        },
        aad_bytes=aad,
    )
    masked = mask_aadhaar(digits)
    blind_idx = compute_aadhaar_blind_index(digits)

    return {
        "db_record": {
            "vault_ref_id": vault_ref_id,
            "user_id": user_id,
            "masked_aadhaar": masked,
            "blind_index": blind_idx,
            "verification_status": "verified_format_and_vaulted",
            "uidai_live_ekyc_ready": True,
            "vault_blob": encrypted_blob,
            "created_at": datetime.now(timezone.utc),
        },
        "public_summary": {
            "vault_ref_id": vault_ref_id,
            "masked_aadhaar": masked,
            "verification_status": "verified_format_and_vaulted",
            "uidai_live_ekyc_ready": True,
            "encryption_alg": EXPECTED_ALG,
        },
    }


def unseal_aadhaar_from_vault(
    vault_blob: Dict[str, Any],
    user_id: str,
    vault_ref_id: str,
    allow_revoked: bool = False,
) -> Dict[str, Any]:
    """Authorized-only decryption helper bound to canonical JSON AAD."""
    aad = _canonical_aad("aadhaar_vault", user_id=user_id, vault_ref_id=vault_ref_id)
    return envelope_decrypt(vault_blob, aad_bytes=aad, allow_revoked=allow_revoked)


def encrypt_chat_message(
    original_text: str,
    translated_text: str,
    inquiry_id: str,
    sender_user_id: str,
) -> Dict[str, Any]:
    """Envelope-encrypts chat messages at rest bound to canonical JSON AAD."""
    aad = _canonical_aad("chat_msg", inquiry_id=inquiry_id, sender_user_id=sender_user_id)
    return envelope_encrypt(
        {"original_text": original_text, "translated_text": translated_text},
        aad_bytes=aad,
    )


def decrypt_chat_message(
    vault_blob: Dict[str, Any],
    inquiry_id: str,
    sender_user_id: str,
) -> Dict[str, str]:
    """Decrypts an envelope-encrypted chat message, failing closed on thread/sender mismatch."""
    aad = _canonical_aad("chat_msg", inquiry_id=inquiry_id, sender_user_id=sender_user_id)
    data = envelope_decrypt(vault_blob, aad_bytes=aad, allow_revoked=False)
    return {
        "original_text": str(data.get("original_text", "")),
        "translated_text": str(data.get("translated_text", "")),
    }
