import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Path, Query, status
from pymongo import DESCENDING, ReturnDocument

from core.audit import append_audit_event, create_audit_checkpoint, verify_audit_chain
from core.crypto_passport import (
    seal_sensitive_metadata,
    sign_passport_payload,
    unseal_sensitive_metadata,
)
from core.idempotency import claim_idempotency, complete_idempotency, release_idempotency
from core.security import check_rate_limit, require_roles
from db.mongo import get_db, get_next_sequence, run_in_transaction
from schemas.passport import PassportRevokeRequest, VerifierDecisionRequest

router = APIRouter(prefix="/api/verifier", tags=["Verifier & Audit"])

_MANDATORY_CHECKS = (
    "artisan_identity_checked",
    "workshop_origin_verified",
    "craft_authenticity_verified",
)


def _require_verifier_district(user: Dict[str, Any], target_district: Optional[str] = None) -> Optional[str]:
    """
    Fail-closed district RBAC guard for verifiers.
    - Admins may access any district.
    - Verifiers MUST have an assigned district_id (empty/null fails closed with 403).
    """
    if user.get("role") == "admin":
        return None
    assigned = (user.get("district_id") or "").strip().upper()
    if not assigned:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verifier account has no assigned district. Access denied.",
        )
    if target_district is not None and assigned != target_district.strip().upper():
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Verifier can only act on records within their assigned district.",
        )
    return assigned


@router.get("/queue")
async def list_verifier_queue(
    district_id: Optional[str] = Query(default=None, max_length=14, pattern=r"^[A-Za-z]{2}-[A-Za-z0-9]{2,10}$"),
    user: Dict[str, Any] = Depends(require_roles("verifier", "admin")),
) -> List[Dict[str, Any]]:
    """Lists submitted batches scoped strictly to the verifier's assigned district (O(1) batch joins)."""
    check_rate_limit(f"verifier_queue:{user['_id']}", max_requests=60, window_seconds=60)
    db = get_db()
    query: Dict[str, Any] = {"lifecycle_status": "submitted_for_verification"}

    assigned_district = _require_verifier_district(user)
    if assigned_district is not None:
        query["district_id"] = assigned_district
    elif district_id and district_id.strip():
        query["district_id"] = district_id.strip().upper()

    cursor = db["product_batches"].find(query).sort("created_at", DESCENDING).limit(100)
    batches = await cursor.to_list(length=100)
    if not batches:
        return []

    # Eliminate N+1 queries with 2 single $in fetches
    product_ids = list({b["product_id"] for b in batches})
    artisan_ids = list({b["artisan_id"] for b in batches})

    products_list = await db["products"].find(
        {"_id": {"$in": product_ids}},
        {"title_en": 1, "title_hi": 1, "craft_category": 1, "gi_tag_name": 1},
    ).to_list(length=len(product_ids))
    artisans_list = await db["artisans"].find(
        {"_id": {"$in": artisan_ids}},
        {"display_name": 1, "district_id": 1},
    ).to_list(length=len(artisan_ids))

    products_map = {p["_id"]: p for p in products_list}
    artisans_map = {a["_id"]: a for a in artisans_list}

    results: List[Dict[str, Any]] = []
    for b in batches:
        results.append(
            {
                "batch_id": b["_id"],
                "batch_code": b["batch_code"],
                "district_id": b["district_id"],
                "quantity": b["quantity"],
                "production_location": b["production_location"],
                "raw_material_origin": b["raw_material_origin"],
                "craft_technique": b["craft_technique"],
                "evidence_urls": b.get("evidence_urls") or [],
                "submitted_at": b["submitted_at"].isoformat() if b.get("submitted_at") else None,
                "product": products_map.get(b["product_id"], {}),
                "artisan_display_name": artisans_map.get(b["artisan_id"], {}).get(
                    "display_name", "UP Artisan"
                ),
            }
        )
    return results


@router.post("/batches/{batch_id}/decide")
async def decide_batch(
    payload: VerifierDecisionRequest,
    batch_id: str = Path(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]{6,64}$"),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("verifier", "admin")),
) -> Dict[str, Any]:
    """
    Atomically approves or rejects a submitted batch inside a MongoDB transaction:
    - Enforces fail-closed district isolation & anti-collusion (verifier != artisan)
    - Encrypts sensitive inspection evidence using AES-256-GCM + AAD
    - On approval, issues a canonical SHA-256 + HMAC-SHA256 v1 signed QR passport
    - Appends an HMAC-sealed hash-chained audit_events entry
    """
    actor_id = str(user["_id"])
    check_rate_limit(f"verifier_decide:{actor_id}", max_requests=40, window_seconds=60)
    idem_payload = {"action": "verifier_decide_batch", "batch_id": batch_id, **payload.model_dump()}
    cached = await claim_idempotency(idempotency_key, actor_id, idem_payload)
    if cached is not None:
        return cached

    db = get_db()
    try:
        batch = await db["product_batches"].find_one({"_id": batch_id})
        if batch is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Batch not found.")

        # 1. Fail-closed district isolation guard
        _require_verifier_district(user, target_district=batch["district_id"])

        # 2. Anti-collusion / self-approval guard
        artisan = await db["artisans"].find_one({"_id": batch["artisan_id"]})
        if artisan is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artisan record missing.")
        if str(artisan["user_id"]) == actor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Conflict of interest: you cannot verify your own artisan batch.",
            )

        product = await db["products"].find_one({"_id": batch["product_id"]})
        if product is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product record missing.")

        # 3. Mandatory physical checklist enforcement for approvals
        if payload.decision == "approved":
            missing_checks = [
                k for k in _MANDATORY_CHECKS if not payload.physical_checklist.get(k, False)
            ]
            if missing_checks:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"All physical verification checks must pass before approval: {', '.join(missing_checks)}",
                )

        now = datetime.now(timezone.utc)
        verification_id = f"vrf_{uuid.uuid4().hex[:12]}"
        aad_context = f"{batch_id}|{batch['district_id']}"

        # 4. Seal sensitive inspection evidence at rest with AES-256-GCM + AAD
        sealed_evidence = seal_sensitive_metadata(
            {
                "verifier_user_id": actor_id,
                "inspection_notes": payload.inspection_notes,
                "geo_lat": payload.geo_lat,
                "geo_lng": payload.geo_lng,
                "evidence_hash": payload.evidence_hash,
                "checked_at": now.isoformat(),
            },
            aad_context=aad_context,
        )

        async def _txn(session) -> Dict[str, Any]:
            target_status = "verified" if payload.decision == "approved" else "rejected"
            update_fields: Dict[str, Any] = {
                "lifecycle_status": target_status,
                "last_verification_id": verification_id,
            }
            if payload.decision == "approved":
                update_fields["verified_at"] = now

            # Atomic state-machine guard prevents concurrent double-approval race
            updated_batch = await db["product_batches"].find_one_and_update(
                {"_id": batch_id, "lifecycle_status": "submitted_for_verification"},
                {"$set": update_fields},
                return_document=ReturnDocument.AFTER,
                session=session,
            )
            if updated_batch is None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Batch is no longer awaiting verification (already processed).",
                )

            verif_doc = {
                "_id": verification_id,
                "batch_id": batch_id,
                "district_id": batch["district_id"],
                "verifier_user_id": actor_id,
                "decision": payload.decision,
                "physical_checklist": payload.physical_checklist,
                "sealed_evidence": sealed_evidence,
                "created_at": now,
            }
            await db["verification_records"].insert_one(verif_doc, session=session)

            if payload.decision == "rejected":
                audit_info = await append_audit_event(
                    event_type="BATCH_REJECTED",
                    entity_type="product_batch",
                    entity_id=batch_id,
                    actor_user_id=actor_id,
                    metadata={
                        "verification_id": verification_id,
                        "district_id": batch["district_id"],
                    },
                    session=session,
                )
                return {
                    "batch_id": batch_id,
                    "decision": "rejected",
                    "verification_id": verification_id,
                    "passport": None,
                    "audit_seq_no": audit_info["seq_no"],
                }

            # Issue cryptographically signed ODOP Passport (v1)
            passport_seq = await get_next_sequence("passports", session=session)
            passport_id = f"ODOP-{batch['district_id']}-{passport_seq:06d}"

            # Zero private PII in canonical signed payload
            signed_payload = {
                "schema_version": "v1",
                "passport_id": passport_id,
                "batch_id": batch_id,
                "batch_code": batch["batch_code"],
                "product_id": product["_id"],
                "product_title_en": product["title_en"],
                "product_title_hi": product.get("title_hi"),
                "craft_category": product["craft_category"],
                "gi_tag_name": product.get("gi_tag_name"),
                "district_id": batch["district_id"],
                "artisan_id": artisan["_id"],
                "artisan_display_name": artisan.get("display_name", "UP Artisan"),
                "production_location": batch["production_location"],
                "raw_material_origin": batch["raw_material_origin"],
                "craft_technique": batch["craft_technique"],
                "quantity": int(batch["quantity"]),
                "verification_id": verification_id,
                "issued_at": now.isoformat(),
            }
            crypto_bundle = sign_passport_payload(signed_payload)

            passport_doc = {
                "_id": passport_id,
                "passport_id": passport_id,
                "batch_id": batch_id,
                "product_id": product["_id"],
                "artisan_id": artisan["_id"],
                "district_id": batch["district_id"],
                "verification_id": verification_id,
                "trust_status": "active",
                "schema_version": crypto_bundle["schema_version"],
                "key_id": crypto_bundle["key_id"],
                "payload_hash": crypto_bundle["payload_hash"],
                "signature": crypto_bundle["signature"],
                "qr_token": crypto_bundle["qr_token"],
                "signed_payload": signed_payload,
                "issued_at": now,
                "revoked_at": None,
                "revocation_reason": None,
            }
            await db["passports"].insert_one(passport_doc, session=session)
            await db["product_batches"].update_one(
                {"_id": batch_id},
                {"$set": {"passport_id": passport_id}},
                session=session,
            )

            audit_info = await append_audit_event(
                event_type="BATCH_APPROVED_AND_PASSPORT_ISSUED",
                entity_type="passport",
                entity_id=passport_id,
                actor_user_id=actor_id,
                metadata={
                    "batch_id": batch_id,
                    "verification_id": verification_id,
                    "district_id": batch["district_id"],
                    "key_id": crypto_bundle["key_id"],
                    "payload_hash": crypto_bundle["payload_hash"],
                },
                session=session,
            )

            return {
                "batch_id": batch_id,
                "decision": "approved",
                "verification_id": verification_id,
                "passport": {
                    "passport_id": passport_id,
                    "trust_status": "active",
                    "schema_version": crypto_bundle["schema_version"],
                    "key_id": crypto_bundle["key_id"],
                    "payload_hash": crypto_bundle["payload_hash"],
                    "qr_token": crypto_bundle["qr_token"],
                    "issued_at": now.isoformat(),
                },
                "audit_seq_no": audit_info["seq_no"],
                "audit_event_hash": audit_info["event_hash"],
            }

        result = await run_in_transaction(_txn)
        await complete_idempotency(idempotency_key, actor_id, result, status_code=200)
        return result
    except Exception:
        await release_idempotency(idempotency_key, actor_id)
        raise


@router.get("/batches/{batch_id}/evidence")
async def unseal_batch_evidence(
    batch_id: str = Path(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]{6,64}$"),
    user: Dict[str, Any] = Depends(require_roles("verifier", "admin")),
) -> Dict[str, Any]:
    """
    Authorized verifier/admin endpoint to decrypt AES-256-GCM sealed inspection evidence.
    Enforces district isolation, verifies GCM AAD tag, and logs EVIDENCE_ACCESSED in audit ledger.
    """
    check_rate_limit(f"evidence_unseal:{user['_id']}", max_requests=20, window_seconds=60)
    db = get_db()
    record = await db["verification_records"].find_one(
        {"batch_id": batch_id},
        sort=[("created_at", DESCENDING)],
    )
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Verification record not found.")

    _require_verifier_district(user, target_district=record["district_id"])
    aad_context = f"{batch_id}|{record['district_id']}"

    try:
        decrypted = unseal_sensitive_metadata(record.get("sealed_evidence") or {}, aad_context=aad_context)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Evidence integrity check failed: {exc}",
        )

    await append_audit_event(
        event_type="EVIDENCE_ACCESSED",
        entity_type="verification_record",
        entity_id=str(record["_id"]),
        actor_user_id=str(user["_id"]),
        metadata={"batch_id": batch_id, "district_id": record["district_id"]},
    )
    return {
        "verification_id": str(record["_id"]),
        "batch_id": batch_id,
        "district_id": record["district_id"],
        "decision": record["decision"],
        "encryption_alg": "AES-256-GCM",
        "aad_verified": True,
        "evidence": decrypted,
    }


@router.post("/passports/{passport_id}/revoke")
async def revoke_passport(
    payload: PassportRevokeRequest,
    passport_id: str = Path(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]{6,64}$"),
    user: Dict[str, Any] = Depends(require_roles("verifier", "admin")),
) -> Dict[str, Any]:
    """Revokes an active passport atomically and records an immutable audit event."""
    check_rate_limit(f"passport_revoke:{user['_id']}", max_requests=20, window_seconds=60)
    db = get_db()
    passport = await db["passports"].find_one({"passport_id": passport_id})
    if passport is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Passport not found.")

    _require_verifier_district(user, target_district=passport["district_id"])

    now = datetime.now(timezone.utc)
    actor_id = str(user["_id"])

    async def _txn(session) -> Dict[str, Any]:
        updated = await db["passports"].find_one_and_update(
            {"passport_id": passport_id, "trust_status": "active"},
            {
                "$set": {
                    "trust_status": "revoked",
                    "revoked_at": now,
                    "revoked_by": actor_id,
                    "revocation_reason": payload.reason,
                }
            },
            return_document=ReturnDocument.AFTER,
            session=session,
        )
        if updated is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Passport is already revoked.",
            )

        await db["product_batches"].update_one(
            {"_id": passport["batch_id"]},
            {"$set": {"lifecycle_status": "revoked"}},
            session=session,
        )
        audit_info = await append_audit_event(
            event_type="PASSPORT_REVOKED",
            entity_type="passport",
            entity_id=passport_id,
            actor_user_id=actor_id,
            metadata={"batch_id": passport["batch_id"], "reason": payload.reason},
            session=session,
        )
        return {
            "passport_id": passport_id,
            "trust_status": "revoked",
            "revoked_at": now.isoformat(),
            "audit_seq_no": audit_info["seq_no"],
        }

    return await run_in_transaction(_txn)


@router.get("/audit/verify")
async def verify_ledger_integrity(
    limit: int = Query(default=1000, ge=1, le=5000),
    _user: Dict[str, Any] = Depends(require_roles("verifier", "admin")),
) -> Dict[str, Any]:
    """Mathematically verifies the hash-chained, HMAC-sealed audit ledger."""
    check_rate_limit(f"audit_verify:{_user['_id']}", max_requests=15, window_seconds=60)
    return await verify_audit_chain(limit=limit)


@router.post("/audit/checkpoint")
async def create_ledger_checkpoint(
    user: Dict[str, Any] = Depends(require_roles("verifier", "admin")),
) -> Dict[str, Any]:
    """Verifies chain integrity and persists a signed checkpoint snapshot."""
    check_rate_limit(f"audit_checkpoint:{user['_id']}", max_requests=10, window_seconds=60)
    return await create_audit_checkpoint(actor_user_id=str(user["_id"]))