"""Anti-Fraud UIDAI-Style Aadhaar KYC Vault Routes (Oracle-Hardened).

Security Guarantees:
- Exact UIDAI Verhoeff checksum validated at Pydantic layer (`SecretStr` + `hide_input_in_errors=True`).
- Envelope AES-256-GCM encryption bound to canonical JSON AAD (`user_id`, `vault_ref_id`).
- Duplicate blind-index fraud check + MongoDB unique index prevents race-condition duplicate identity linking.
- Generic 409 error prevents Aadhaar-existence enumeration oracle while auditing duplicate attempts safely.
- ZERO raw Aadhaar digits, ZERO `vault_blob`, ZERO `blind_index` ever returned in API responses or logs.
"""

from datetime import datetime, timezone
from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from core.aadhaar_vault import compute_aadhaar_blind_index, seal_aadhaar_to_vault
from core.audit import append_audit_event
from core.security import check_rate_limit, require_roles
from db.mongo import get_db
from schemas.step4 import AadhaarVerifyRequest

router = APIRouter(prefix="/api/kyc", tags=["Aadhaar KYC Vault"])

_GENERIC_CONFLICT_DETAIL = "Aadhaar verification could not be completed. Please check your details or contact support."


@router.post("/aadhaar/verify", status_code=status.HTTP_200_OK)
async def verify_aadhaar_kyc(
    payload: AadhaarVerifyRequest,
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    """Verifies UIDAI Verhoeff checksum, blocks duplicate-Aadhaar fraud, and seals into Envelope AES-256-GCM Vault."""
    user_id = str(user["_id"])
    check_rate_limit(
        f"kyc_verify:{user_id}",
        max_requests=5,
        window_seconds=300,
        detail="Too many KYC verification attempts. Please wait 5 minutes.",
    )

    db = get_db()
    existing_for_user = await db["kyc_vault"].find_one(
        {"user_id": user_id},
        {"vault_ref_id": 1, "masked_aadhaar": 1, "verification_status": 1, "uidai_live_ekyc_ready": 1, "created_at": 1},
    )
    if existing_for_user is not None:
        created = existing_for_user.get("created_at")
        return {
            "kyc_verified": True,
            "already_verified": True,
            "vault_ref_id": existing_for_user["vault_ref_id"],
            "masked_aadhaar": existing_for_user["masked_aadhaar"],
            "verification_status": existing_for_user.get("verification_status", "verified_format_and_vaulted"),
            "uidai_live_ekyc_ready": bool(existing_for_user.get("uidai_live_ekyc_ready", True)),
            "verified_at": created.isoformat() if isinstance(created, datetime) else str(created or ""),
        }

    digits = payload.aadhaar_number.get_secret_value()
    blind_index = compute_aadhaar_blind_index(digits)

    # Anti-fraud check: block linking the same Aadhaar to a different user account (oracle-safe response)
    duplicate = await db["kyc_vault"].find_one({"blind_index": blind_index}, {"user_id": 1})
    if duplicate is not None and str(duplicate.get("user_id")) != user_id:
        await append_audit_event(
            event_type="AADHAAR_DUPLICATE_BLOCKED",
            entity_type="kyc_vault",
            entity_id=user_id,
            actor_user_id=user_id,
            metadata={"role": str(user.get("role", "")), "reason": "duplicate_blind_index"},
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_GENERIC_CONFLICT_DETAIL,
        )

    sealed = seal_aadhaar_to_vault(
        raw_aadhaar=digits,
        user_id=user_id,
        consent_given=payload.consent_given,
    )
    db_record = sealed["db_record"]
    public_summary = sealed["public_summary"]
    now = datetime.now(timezone.utc)

    try:
        await db["kyc_vault"].insert_one(db_record)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=_GENERIC_CONFLICT_DETAIL,
        )

    await db["users"].update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "kyc_verified": True,
                "masked_aadhaar": public_summary["masked_aadhaar"],
                "kyc_vault_ref_id": public_summary["vault_ref_id"],
                "kyc_verified_at": now,
                "updated_at": now,
            }
        },
    )

    await append_audit_event(
        event_type="AADHAAR_KYC_VERIFIED",
        entity_type="kyc_vault",
        entity_id=public_summary["vault_ref_id"],
        actor_user_id=user_id,
        metadata={
            "role": str(user.get("role", "")),
            "masked_aadhaar": public_summary["masked_aadhaar"],
            "encryption_alg": public_summary["encryption_alg"],
        },
    )

    return {
        "kyc_verified": True,
        "already_verified": False,
        **public_summary,
        "verified_at": now.isoformat(),
    }


@router.get("/status")
async def get_my_kyc_status(
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan", "verifier")),
) -> Dict[str, Any]:
    """Returns safe KYC verification status for the authenticated user (never exposes raw Aadhaar or ciphertext)."""
    user_id = str(user["_id"])
    check_rate_limit(f"kyc_status:{user_id}", max_requests=30, window_seconds=60)
    if user.get("role") == "verifier":
        return {
            "kyc_verified": True,
            "role": "verifier",
            "verification_status": "pre_provisioned_government_officer",
            "masked_aadhaar": None,
            "vault_ref_id": None,
        }

    db = get_db()
    record = await db["kyc_vault"].find_one(
        {"user_id": user_id},
        {"vault_ref_id": 1, "masked_aadhaar": 1, "verification_status": 1, "created_at": 1},
    )
    if record is None:
        return {
            "kyc_verified": False,
            "role": str(user.get("role", "")),
            "verification_status": "not_verified",
            "masked_aadhaar": None,
            "vault_ref_id": None,
        }

    created = record.get("created_at")
    return {
        "kyc_verified": True,
        "role": str(user.get("role", "")),
        "verification_status": record.get("verification_status", "verified_format_and_vaulted"),
        "masked_aadhaar": record.get("masked_aadhaar"),
        "vault_ref_id": record.get("vault_ref_id"),
        "verified_at": created.isoformat() if isinstance(created, datetime) else str(created or ""),
    }
