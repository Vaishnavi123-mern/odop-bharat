import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pymongo import DESCENDING, ReturnDocument
from pymongo.errors import DuplicateKeyError

from core.audit import append_audit_event
from core.security import check_rate_limit, require_roles
from db.mongo import get_db
from schemas.catalog import BatchCreateRequest, BatchPublic, BatchSubmitRequest

router = APIRouter(prefix="/api/batches", tags=["Batches"])


def _to_public_batch(doc: Dict[str, Any]) -> BatchPublic:
    def _iso(val: Any) -> Any:
        return val.isoformat() if isinstance(val, datetime) else val

    return BatchPublic(
        batch_id=str(doc["_id"]),
        product_id=str(doc["product_id"]),
        artisan_id=str(doc["artisan_id"]),
        district_id=str(doc["district_id"]),
        batch_code=str(doc["batch_code"]),
        quantity=int(doc["quantity"]),
        production_location=str(doc["production_location"]),
        raw_material_origin=str(doc["raw_material_origin"]),
        craft_technique=str(doc["craft_technique"]),
        evidence_urls=list(doc.get("evidence_urls") or []),
        lifecycle_status=doc["lifecycle_status"],
        passport_id=doc.get("passport_id"),
        created_at=str(_iso(doc.get("created_at")) or ""),
        submitted_at=_iso(doc.get("submitted_at")),
        verified_at=_iso(doc.get("verified_at")),
    )


@router.post("", response_model=BatchPublic, status_code=status.HTTP_201_CREATED)
async def create_batch(
    payload: BatchCreateRequest,
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> BatchPublic:
    check_rate_limit(f"batch_create:{user['_id']}", max_requests=30, window_seconds=60)
    db = get_db()
    artisan = await db["artisans"].find_one({"user_id": user["_id"]}, {"_id": 1})
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Artisan profile not found.",
        )

    # Strict ownership guard: artisan can only create batches for their own product
    product = await db["products"].find_one(
        {"_id": payload.product_id, "artisan_id": artisan["_id"]}
    )
    if product is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product not found or does not belong to your artisan account.",
        )

    now = datetime.now(timezone.utc)
    batch_id = f"bch_{uuid.uuid4().hex[:12]}"
    doc = {
        "_id": batch_id,
        "product_id": product["_id"],
        "artisan_id": artisan["_id"],
        "district_id": product["district_id"],
        "batch_code": payload.batch_code,
        "quantity": int(payload.quantity),
        "production_location": payload.production_location.strip(),
        "raw_material_origin": payload.raw_material_origin.strip(),
        "craft_technique": payload.craft_technique.strip(),
        "evidence_urls": payload.evidence_urls,
        "lifecycle_status": "draft",
        "passport_id": None,
        "created_at": now,
        "submitted_at": None,
        "verified_at": None,
    }
    try:
        await db["product_batches"].insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Batch code '{payload.batch_code}' already exists for your account.",
        )

    await append_audit_event(
        event_type="BATCH_CREATED",
        entity_type="product_batch",
        entity_id=batch_id,
        actor_user_id=str(user["_id"]),
        metadata={
            "product_id": product["_id"],
            "district_id": product["district_id"],
            "batch_code": payload.batch_code,
            "quantity": payload.quantity,
        },
    )
    return _to_public_batch(doc)


@router.get("/mine", response_model=List[BatchPublic])
async def list_my_batches(
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> List[BatchPublic]:
    db = get_db()
    artisan = await db["artisans"].find_one({"user_id": user["_id"]}, {"_id": 1})
    if artisan is None:
        return []
    cursor = (
        db["product_batches"]
        .find({"artisan_id": artisan["_id"]})
        .sort("created_at", DESCENDING)
        .limit(100)
    )
    docs = await cursor.to_list(length=100)
    return [_to_public_batch(d) for d in docs]


@router.post("/{batch_id}/submit", response_model=BatchPublic)
async def submit_batch_for_verification(
    payload: BatchSubmitRequest,
    batch_id: str = Path(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]{6,64}$"),
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> BatchPublic:
    check_rate_limit(f"batch_submit:{user['_id']}", max_requests=30, window_seconds=60)
    db = get_db()
    artisan = await db["artisans"].find_one({"user_id": user["_id"]}, {"_id": 1})
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Artisan profile not found.",
        )

    existing = await db["product_batches"].find_one(
        {"_id": batch_id, "artisan_id": artisan["_id"]}
    )
    if existing is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Batch not found or does not belong to your account.",
        )

    merged_urls = list(dict.fromkeys((existing.get("evidence_urls") or []) + payload.additional_evidence_urls))[:6]
    now = datetime.now(timezone.utc)

    # Atomic state transition: only draft or rejected batches may be submitted
    updated = await db["product_batches"].find_one_and_update(
        {
            "_id": batch_id,
            "artisan_id": artisan["_id"],
            "lifecycle_status": {"$in": ["draft", "rejected"]},
        },
        {
            "$set": {
                "lifecycle_status": "submitted_for_verification",
                "evidence_urls": merged_urls,
                "submission_note": payload.submission_note.strip() if payload.submission_note else None,
                "submitted_at": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Batch cannot be submitted from status '{existing.get('lifecycle_status')}'.",
        )

    await append_audit_event(
        event_type="BATCH_SUBMITTED",
        entity_type="product_batch",
        entity_id=batch_id,
        actor_user_id=str(user["_id"]),
        metadata={"district_id": updated["district_id"], "evidence_count": len(merged_urls)},
    )
    return _to_public_batch(updated)