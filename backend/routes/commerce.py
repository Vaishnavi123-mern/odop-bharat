"""Commerce Routes: Anti-Fraud Aadhaar-Gated Direct Orders & Fair B2B Bulk Allocator (Race & Replay Hardened).

Security & Anti-Fraud Guarantees:
- Mandatory Aadhaar KYC Gate (`_require_aadhaar_kyc`): unverified accounts CANNOT place direct or bulk orders.
- Atomic Replay Protection (`Idempotency-Key` header): prevents duplicate order creation on double-click or replay.
- Server-Authoritative Pricing: order totals computed strictly from MongoDB `unit_price_inr` using exact `Decimal`.
- Atomic TOCTOU-Safe Allocation Consent: conditional MongoDB update (`consent_status == "pending_consent"`) ensures
  parallel double-accept requests can NEVER double-increment `active_workload`.
- Fair B2B Bulk Allocator: distributes large orders across artisans by spare capacity + low-workload fairness
  + optional priority boost for UP's 12 low-export focus districts (< ₹10 Cr), with 48-hour artisan consent windows.
"""

import re
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Path, status
from pymongo import DESCENDING
from pymongo.errors import DuplicateKeyError

from core.audit import append_audit_event
from core.security import check_rate_limit, require_roles
from data.up_odop_catalog import get_district_by_id
from db.mongo import get_db
from schemas.step4 import (
    AllocationConsentRequest,
    BulkOrderCreateRequest,
    DirectOrderCreateRequest,
)

router = APIRouter(prefix="/api/orders", tags=["Commerce & Fair Bulk Allocator"])

_IDEMPOTENCY_RE = re.compile(r"^[A-Za-z0-9._-]{8,64}$")


def _to_inr(amount: Decimal) -> float:
    return float(amount.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


async def _require_aadhaar_kyc(user: Dict[str, Any]) -> None:
    """Anti-fraud gate: blocks order placement until UIDAI Verhoeff Aadhaar KYC Vault is verified."""
    if user.get("kyc_verified") is True:
        return
    db = get_db()
    vault_doc = await db["kyc_vault"].find_one({"user_id": str(user["_id"])}, {"_id": 1})
    if vault_doc is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Aadhaar KYC verification is required before placing orders to prevent fraudulent bookings. Complete POST /api/kyc/aadhaar/verify first.",
        )


async def _claim_idempotency_key(key: Optional[str], actor_user_id: str, scope: str) -> None:
    """Atomically claims an optional Idempotency-Key (24h TTL) to block duplicate order replays."""
    if not key:
        return
    cleaned = key.strip()
    if not _IDEMPOTENCY_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Idempotency-Key header format (expected 8-64 alphanumeric/._- characters).",
        )
    db = get_db()
    now = datetime.now(timezone.utc)
    try:
        await db["idempotency_keys"].insert_one(
            {
                "key": f"{scope}:{cleaned}",
                "actor_user_id": actor_user_id,
                "created_at": now,
                "expires_at": now + timedelta(hours=24),
            }
        )
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate request detected for this Idempotency-Key.",
        )


@router.post("/direct", status_code=status.HTTP_201_CREATED)
async def create_direct_order(
    payload: DirectOrderCreateRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Places a KYC-verified direct order on an active ODOP product (server-calculated exact Decimal total)."""
    buyer_user_id = str(user["_id"])
    check_rate_limit(
        f"order_direct:{buyer_user_id}",
        max_requests=15,
        window_seconds=60,
        detail="Too many order requests. Please wait a minute.",
    )
    await _require_aadhaar_kyc(user)
    await _claim_idempotency_key(idempotency_key, buyer_user_id, scope="direct_order")

    db = get_db()
    product = await db["products"].find_one({"_id": payload.product_id, "status": "active"})
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active product not found.")

    min_qty = int(product.get("min_order_qty", 1))
    if payload.quantity < min_qty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum order quantity for this product is {min_qty}.",
        )

    raw_price = product.get("unit_price_inr")
    if raw_price is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Product pricing is missing.")
    unit_price = Decimal(str(raw_price))
    if unit_price <= Decimal("0"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Product pricing is currently invalid and cannot be ordered.",
        )
    total_inr = _to_inr(unit_price * Decimal(payload.quantity))

    order_id = f"ord_{uuid.uuid4().hex[:14]}"
    now = datetime.now(timezone.utc)
    order_doc = {
        "_id": order_id,
        "order_type": "direct",
        "product_id": str(product["_id"]),
        "product_title": str(product.get("title_en", "ODOP Product")),
        "district_id": str(product.get("district_id", "")),
        "artisan_id": str(product["artisan_id"]),
        "artisan_name": str(product.get("artisan_name", "UP Artisan")),
        "buyer_user_id": buyer_user_id,
        "buyer_name": str(user.get("full_name", "Verified Buyer")),
        "buyer_kyc_verified": True,
        "quantity": payload.quantity,
        "unit_price_inr": _to_inr(unit_price),
        "total_amount_inr": total_inr,
        "shipping_city": payload.shipping_city,
        "shipping_country": payload.shipping_country,
        "notes": payload.notes,
        "status": "confirmed_pending_dispatch",
        "created_at": now,
        "updated_at": now,
    }
    await db["orders"].insert_one(order_doc)

    await append_audit_event(
        event_type="DIRECT_ORDER_CREATED",
        entity_type="order",
        entity_id=order_id,
        actor_user_id=buyer_user_id,
        metadata={
            "product_id": order_doc["product_id"],
            "artisan_id": order_doc["artisan_id"],
            "quantity": payload.quantity,
            "total_amount_inr": total_inr,
        },
    )

    return {
        "order_id": order_id,
        "product_id": order_doc["product_id"],
        "product_title": order_doc["product_title"],
        "artisan_name": order_doc["artisan_name"],
        "district_id": order_doc["district_id"],
        "quantity": payload.quantity,
        "unit_price_inr": order_doc["unit_price_inr"],
        "total_amount_inr": total_inr,
        "shipping_city": payload.shipping_city,
        "shipping_country": payload.shipping_country,
        "status": order_doc["status"],
        "buyer_kyc_verified": True,
        "created_at": now.isoformat(),
    }


@router.get("/mine")
async def list_my_orders(
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> List[Dict[str, Any]]:
    """Lists orders strictly scoped to the authenticated buyer or artisan."""
    db = get_db()
    role = str(user.get("role"))
    if role == "buyer":
        query = {"buyer_user_id": str(user["_id"])}
    else:
        artisan = await db["artisans"].find_one({"user_id": user["_id"]}, {"_id": 1})
        if artisan is None:
            return []
        query = {"artisan_id": str(artisan["_id"])}

    cursor = db["orders"].find(query).sort("created_at", DESCENDING).limit(50)
    docs = await cursor.to_list(length=50)
    results: List[Dict[str, Any]] = []
    for d in docs:
        created = d.get("created_at")
        results.append(
            {
                "order_id": str(d["_id"]),
                "product_id": d.get("product_id"),
                "product_title": d.get("product_title"),
                "district_id": d.get("district_id"),
                "artisan_name": d.get("artisan_name"),
                "buyer_name": d.get("buyer_name"),
                "quantity": int(d.get("quantity", 0)),
                "unit_price_inr": float(d.get("unit_price_inr", 0.0)),
                "total_amount_inr": float(d.get("total_amount_inr", 0.0)),
                "shipping_city": d.get("shipping_city"),
                "shipping_country": d.get("shipping_country"),
                "status": d.get("status"),
                "payment_mode": d.get("payment_mode"),
                "payment_status": d.get("payment_status"),
                "escrow_status": d.get("escrow_status"),
                "settlement_status": d.get("settlement_status"),
                "pfms_utr": d.get("pfms_utr"),
                "refund_ref": d.get("refund_ref"),
                "created_at": created.isoformat() if isinstance(created, datetime) else str(created or ""),
            }
        )
    return results


@router.post("/bulk", status_code=status.HTTP_201_CREATED)
async def create_fair_bulk_order(
    payload: BulkOrderCreateRequest,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Creates a KYC-verified B2B Bulk Order and runs the Fair Artisan Allocation Algorithm (48h consent window)."""
    buyer_user_id = str(user["_id"])
    check_rate_limit(
        f"order_bulk:{buyer_user_id}",
        max_requests=10,
        window_seconds=60,
        detail="Too many bulk order requests. Please wait a minute.",
    )
    await _require_aadhaar_kyc(user)
    await _claim_idempotency_key(idempotency_key, buyer_user_id, scope="bulk_order")

    db = get_db()
    district_info = get_district_by_id(payload.district_id)
    is_low_export = bool(district_info and district_info.get("low_export_focus"))

    cursor = db["artisans"].find({"district_id": payload.district_id}).limit(100)
    artisans = await cursor.to_list(length=100)
    if not artisans:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No registered artisans found in district '{payload.district_id}' for bulk allocation.",
        )

    scored: List[Dict[str, Any]] = []
    for art in artisans:
        capacity = max(10, int(art.get("monthly_capacity", 100)))
        workload = max(0, int(art.get("active_workload", 0)))
        spare = max(0, capacity - workload)
        if spare <= 0:
            continue
        utilization = workload / capacity
        verified_bonus = 0.25 if art.get("is_verified_artisan") else 0.0
        low_export_bonus = 0.20 if (payload.prioritize_low_export_districts and is_low_export) else 0.0
        fairness_score = round((1.0 - utilization) + verified_bonus + low_export_bonus, 4)
        scored.append({"artisan": art, "spare": spare, "fairness_score": fairness_score})

    if not scored:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="All artisans in this district are currently at full monthly capacity.",
        )

    scored.sort(key=lambda item: (-item["fairness_score"], item["artisan"].get("active_workload", 0)))

    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(hours=48)
    bulk_order_id = f"blk_{uuid.uuid4().hex[:14]}"

    remaining = payload.total_quantity
    allocations_to_insert: List[Dict[str, Any]] = []
    allocations_public: List[Dict[str, Any]] = []

    for item in scored:
        if remaining <= 0:
            break
        art = item["artisan"]
        assigned = min(remaining, item["spare"])
        if assigned <= 0:
            continue
        remaining -= assigned
        alloc_id = f"alc_{uuid.uuid4().hex[:12]}"
        alloc_doc = {
            "_id": alloc_id,
            "bulk_order_id": bulk_order_id,
            "artisan_id": str(art["_id"]),
            "artisan_user_id": str(art["user_id"]),
            "artisan_name": str(art.get("display_name", "UP Artisan")),
            "district_id": payload.district_id,
            "allocated_quantity": assigned,
            "max_unit_price_inr": _to_inr(Decimal(str(payload.max_unit_price_inr))),
            "fairness_score": item["fairness_score"],
            "consent_status": "pending_consent",
            "reservation_expires_at": expires_at,
            "created_at": now,
            "updated_at": now,
        }
        allocations_to_insert.append(alloc_doc)
        allocations_public.append(
            {
                "allocation_id": alloc_id,
                "artisan_id": alloc_doc["artisan_id"],
                "artisan_name": alloc_doc["artisan_name"],
                "allocated_quantity": assigned,
                "fairness_score": item["fairness_score"],
                "consent_status": "pending_consent",
                "reservation_expires_at": expires_at.isoformat(),
            }
        )

    allocated_total = payload.total_quantity - remaining
    bulk_status = "allocated_pending_consent" if remaining == 0 else "partially_allocated_pending_consent"

    bulk_doc = {
        "_id": bulk_order_id,
        "buyer_user_id": buyer_user_id,
        "buyer_name": str(user.get("full_name", "Verified B2B Buyer")),
        "district_id": payload.district_id,
        "craft_category": payload.craft_category,
        "total_quantity": payload.total_quantity,
        "allocated_quantity": allocated_total,
        "unallocated_quantity": remaining,
        "max_unit_price_inr": _to_inr(Decimal(str(payload.max_unit_price_inr))),
        "delivery_deadline_days": payload.delivery_deadline_days,
        "low_export_district_priority_applied": bool(payload.prioritize_low_export_districts and is_low_export),
        "status": bulk_status,
        "created_at": now,
        "updated_at": now,
    }
    await db["bulk_orders"].insert_one(bulk_doc)
    await db["order_allocations"].insert_many(allocations_to_insert)

    await append_audit_event(
        event_type="BULK_ORDER_ALLOCATED",
        entity_type="bulk_order",
        entity_id=bulk_order_id,
        actor_user_id=buyer_user_id,
        metadata={
            "district_id": payload.district_id,
            "total_quantity": payload.total_quantity,
            "allocated_quantity": allocated_total,
            "artisan_count": len(allocations_to_insert),
        },
    )

    return {
        "bulk_order_id": bulk_order_id,
        "district_id": payload.district_id,
        "craft_category": payload.craft_category,
        "total_quantity": payload.total_quantity,
        "allocated_quantity": allocated_total,
        "unallocated_quantity": remaining,
        "status": bulk_status,
        "reservation_window_hours": 48,
        "allocations": allocations_public,
    }


@router.get("/allocations/mine")
async def list_my_bulk_allocations(
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> List[Dict[str, Any]]:
    """Lists B2B bulk order allocations assigned to the authenticated artisan."""
    db = get_db()
    cursor = (
        db["order_allocations"]
        .find({"artisan_user_id": str(user["_id"])})
        .sort("created_at", DESCENDING)
        .limit(50)
    )
    docs = await cursor.to_list(length=50)
    results: List[Dict[str, Any]] = []
    for d in docs:
        exp = d.get("reservation_expires_at")
        results.append(
            {
                "allocation_id": str(d["_id"]),
                "bulk_order_id": d.get("bulk_order_id"),
                "district_id": d.get("district_id"),
                "allocated_quantity": int(d.get("allocated_quantity", 0)),
                "max_unit_price_inr": float(d.get("max_unit_price_inr", 0.0)),
                "fairness_score": float(d.get("fairness_score", 0.0)),
                "consent_status": d.get("consent_status"),
                "reservation_expires_at": exp.isoformat() if isinstance(exp, datetime) else str(exp or ""),
            }
        )
    return results


@router.post("/allocations/{allocation_id}/consent")
async def respond_to_bulk_allocation(
    payload: AllocationConsentRequest,
    allocation_id: str = Path(..., min_length=6, max_length=64, pattern=r"^alc_[A-Za-z0-9]+$"),
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> Dict[str, Any]:
    """Artisan accepts or declines their assigned bulk allocation atomically (TOCTOU race-proof)."""
    artisan_user_id = str(user["_id"])
    check_rate_limit(f"alloc_consent:{artisan_user_id}", max_requests=20, window_seconds=60)
    db = get_db()
    alloc = await db["order_allocations"].find_one({"_id": allocation_id})
    if alloc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Allocation not found.")

    if str(alloc.get("artisan_user_id")) != artisan_user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied: this allocation does not belong to your artisan account.",
        )

    now = datetime.now(timezone.utc)
    exp = alloc.get("reservation_expires_at")
    if isinstance(exp, datetime):
        exp_utc = exp if exp.tzinfo else exp.replace(tzinfo=timezone.utc)
        if now > exp_utc:
            await db["order_allocations"].update_one(
                {"_id": allocation_id, "consent_status": "pending_consent"},
                {"$set": {"consent_status": "expired", "updated_at": now}},
            )
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail="This 48-hour bulk allocation reservation has expired.",
            )

    # Atomic conditional state transition prevents concurrent double-accept workload inflation
    update_res = await db["order_allocations"].update_one(
        {
            "_id": allocation_id,
            "artisan_user_id": artisan_user_id,
            "consent_status": "pending_consent",
        },
        {
            "$set": {
                "consent_status": payload.decision,
                "artisan_note": payload.artisan_note,
                "responded_at": now,
                "updated_at": now,
            }
        },
    )
    if update_res.modified_count == 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Allocation has already been finalized.",
        )

    if payload.decision == "accepted":
        await db["artisans"].update_one(
            {"_id": alloc["artisan_id"]},
            {"$inc": {"active_workload": int(alloc["allocated_quantity"])}, "$set": {"updated_at": now}},
        )

    await append_audit_event(
        event_type="BULK_ALLOCATION_RESPONDED",
        entity_type="order_allocation",
        entity_id=allocation_id,
        actor_user_id=artisan_user_id,
        metadata={
            "bulk_order_id": alloc["bulk_order_id"],
            "decision": payload.decision,
            "allocated_quantity": int(alloc["allocated_quantity"]),
        },
    )

    return {
        "allocation_id": allocation_id,
        "bulk_order_id": alloc["bulk_order_id"],
        "consent_status": payload.decision,
        "allocated_quantity": int(alloc["allocated_quantity"]),
        "responded_at": now.isoformat(),
    }
