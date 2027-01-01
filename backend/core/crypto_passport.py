import base64
import binascii
import hashlib
import hmac
import json
import os
import re
from typing import Any, Dict, Optional, Tuple

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

from config import get_settings

_PASSPORT_DOMAIN = b"ODOP-BHARAT-PASSPORT-V1"
_KDF_SALT = b"odop-bharat-hkdf-salt-v1"
_QR_TOKEN_RE = re.compile(
    r"\Aodop\.v1\.([A-Za-z0-9_-]{1,24})\.(ODOP-[A-Z0-9-]{6,40})\.([0-9a-f]{64})\Z"
)


def canonical_json_bytes(payload: Dict[str, Any]) -> bytes:
    """Deterministic canonical UTF-8 JSON serialization (strict RFC 8259, no NaN/Infinity)."""
    return json.dumps(
        payload,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False,
        allow_nan=False,
    ).encode("utf-8")


def sha256_hex(payload: Dict[str, Any]) -> str:
    return hashlib.sha256(canonical_json_bytes(payload)).hexdigest()


def derive_subkey(master_secret: str, info: bytes, length: int = 32) -> bytes:
    """Derives a domain-separated cryptographic subkey using HKDF-SHA256."""
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=length,
        salt=_KDF_SALT,
        info=info,
    )
    return hkdf.derive(master_secret.encode("utf-8"))


def sign_passport_payload(payload: Dict[str, Any]) -> Dict[str, str]:
    """
    Signs a canonical ODOP Passport payload using domain-separated HMAC-SHA256
    with the active key from QR_KEYS_JSON (supports zero-downtime key rotation).
    """
    settings = get_settings()
    key_id = settings.QR_ACTIVE_KEY_ID
    master_secret = settings.qr_keys[key_id]

    payload_hash = sha256_hex(payload)
    signing_key = derive_subkey(master_secret, f"odop-passport-hmac-v1:{key_id}".encode("utf-8"))
    signing_input = _PASSPORT_DOMAIN + b"\n" + key_id.encode("utf-8") + b"\n" + payload_hash.encode("ascii")
    signature = hmac.new(signing_key, signing_input, hashlib.sha256).hexdigest()

    passport_id = str(payload["passport_id"])
    qr_token = f"odop.v1.{key_id}.{passport_id}.{signature}"

    return {
        "schema_version": "v1",
        "key_id": key_id,
        "payload_hash": payload_hash,
        "signature": signature,
        "qr_token": qr_token,
    }


def verify_passport_signature(
    payload: Dict[str, Any],
    key_id: str,
    stored_payload_hash: str,
    signature: str,
) -> Tuple[bool, str]:
    """
    Constant-time verification of a passport's canonical SHA-256 hash and HMAC-SHA256 signature.
    Checks key revocation before verifying cryptographic tags.
    """
    settings = get_settings()
    if not key_id or key_id in settings.revoked_key_ids:
        return False, "KEY_REVOKED"

    master_secret = settings.qr_keys.get(key_id)
    if not master_secret:
        return False, "UNKNOWN_KEY_ID"

    recomputed_hash = sha256_hex(payload)
    if not hmac.compare_digest(recomputed_hash.encode("utf-8"), str(stored_payload_hash or "").encode("utf-8")):
        return False, "PAYLOAD_TAMPERED"

    signing_key = derive_subkey(master_secret, f"odop-passport-hmac-v1:{key_id}".encode("utf-8"))
    signing_input = (
        _PASSPORT_DOMAIN + b"\n" + key_id.encode("utf-8") + b"\n" + recomputed_hash.encode("ascii")
    )
    expected_sig = hmac.new(signing_key, signing_input, hashlib.sha256).hexdigest()

    if not hmac.compare_digest(expected_sig.encode("utf-8"), str(signature or "").encode("utf-8")):
        return False, "SIGNATURE_INVALID"

    return True, "VERIFIED"


def parse_qr_token(qr_token: str) -> Optional[Dict[str, str]]:
    """Strictly parses and validates an odop.v1 QR token string (immune to trailing-newline bypass)."""
    if not qr_token or len(qr_token) > 256:
        return None
    if "\n" in qr_token or "\r" in qr_token:
        return None
    match = _QR_TOKEN_RE.match(qr_token.strip())
    if not match:
        return None
    return {
        "schema_version": "v1",
        "key_id": match.group(1),
        "passport_id": match.group(2),
        "signature": match.group(3),
    }


def seal_sensitive_metadata(data: Dict[str, Any], aad_context: str) -> Dict[str, str]:
    """
    Encrypts sensitive verifier inspection metadata (GPS, remarks, device notes) at rest
    using AES-256-GCM with an HKDF-derived key, 96-bit random nonce, and mandatory context-bound AAD.
    """
    if not aad_context or not aad_context.strip():
        raise ValueError("Non-empty AAD context is required for AES-256-GCM sealing")

    settings = get_settings()
    key_id = settings.QR_ACTIVE_KEY_ID
    master_secret = settings.qr_keys[key_id]

    aes_key = derive_subkey(master_secret, f"odop-evidence-aesgcm-v1:{key_id}".encode("utf-8"))
    nonce = os.urandom(12)  # 96-bit NIST-recommended GCM nonce
    aesgcm = AESGCM(aes_key)
    ciphertext = aesgcm.encrypt(
        nonce,
        canonical_json_bytes(data),
        aad_context.encode("utf-8"),
    )

    return {
        "alg": "AES-256-GCM",
        "key_id": key_id,
        "nonce_b64": base64.urlsafe_b64encode(nonce).decode("ascii"),
        "ciphertext_b64": base64.urlsafe_b64encode(ciphertext).decode("ascii"),
    }


def unseal_sensitive_metadata(sealed: Dict[str, str], aad_context: str) -> Dict[str, Any]:
    """
    Authenticates and decrypts an AES-256-GCM evidence envelope.
    Raises ValueError if the key is missing or if encoding/nonce/ciphertext/AAD was tampered with.
    """
    if not aad_context or not aad_context.strip():
        raise ValueError("Non-empty AAD context is required for AES-256-GCM unsealing")
    if not isinstance(sealed, dict) or sealed.get("alg") != "AES-256-GCM":
        raise ValueError("Unsupported encryption algorithm")

    settings = get_settings()
    key_id = str(sealed.get("key_id", ""))
    master_secret = settings.qr_keys.get(key_id)
    if not master_secret:
        raise ValueError("Encryption key not available")

    try:
        nonce = base64.urlsafe_b64decode(str(sealed.get("nonce_b64", "")).encode("ascii"))
        ciphertext = base64.urlsafe_b64decode(str(sealed.get("ciphertext_b64", "")).encode("ascii"))
    except (binascii.Error, ValueError) as exc:
        raise ValueError("Corrupted encrypted envelope encoding") from exc

    if len(nonce) != 12 or len(ciphertext) < 16:
        raise ValueError("Invalid AES-256-GCM nonce or ciphertext length")

    aes_key = derive_subkey(master_secret, f"odop-evidence-aesgcm-v1:{key_id}".encode("utf-8"))
    try:
        plaintext = AESGCM(aes_key).decrypt(nonce, ciphertext, aad_context.encode("utf-8"))
    except InvalidTag as exc:
        raise ValueError("AES-256-GCM authentication tag verification failed (tampering detected)") from exc

    return json.loads(plaintext.decode("utf-8"))


def hash_ip_privacy(ip: str) -> str:
    """
    Computes a keyed privacy-preserving hash of a client IP for clone/velocity anomaly detection.
    Derived from JWT_SECRET so QR key rotation does not disrupt active scan windows.
    """
    settings = get_settings()
    privacy_key = derive_subkey(settings.JWT_SECRET, b"odop-scan-ip-privacy-v1")
    return hmac.new(privacy_key, ip.strip().encode("utf-8"), hashlib.sha256).hexdigest()[:32]