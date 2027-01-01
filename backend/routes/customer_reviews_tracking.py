"""Verified-Buyer Reviews, Flipkart-Style Order Tracking & Atomic Cancel/Return (Red-Team Audited).

Security Guarantees:
- Public Reviews Aggregation Rate-Limited by IP (blocks MongoDB CPU DoS).
- Verified-Purchase Review Gate: only buyers with a real non-cancelled order for `product_id` can review it.
- Unique Compound Index prevents duplicate review bombing (1 review per buyer per product).
- Strict Anti-IDOR on Tracking, Cancel & Return + Rate Limits on all endpoints.
- Atomic TOCTOU-Safe Conditional Updates for Cancel & 7-Day Return Window + Audit Ledger Logging.
"""

import re
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pymongo import DESCENDING
from pymongo.errors import DuplicateKeyError

from core.audit import append_audit_event
from core.security import check_rate_limit, get_client_ip, require_roles
from db.mongo import get_db

router = APIRouter(tags=["Reviews & Order Tracking"])

_PROD_ID_RE = r"^[A-Za-z0-9_-]{6,64}$"
_ORDER_ID_RE = r"^ord_[A-Za-z0-9]{8,32}$"
_XSS_OR_BIDI_RE = re.compile(
    r"(?i)(?:<\s*script|javascript:|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069])"
)
_RETURN_WINDOW_DAYS = 7

_STAGE_ORDER = [
    ("confirmed_pending_dispatch", "Order Confirmed", "Verified by ODOP Bharat"),
    ("packed", "Packed & QR Sealed", "HMAC-SHA256 Anti-Fraud Seal Applied"),
    ("shipped", "Shipped", "Dispatched from UP Artisan Cluster"),
    ("delivered", "Delivered", "Delivered to Customer"),
]


class ReviewCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    rating: int = Field(..., ge=1, le=5)
    comment: str = Field(..., min_length=3, max_length=600)

    @field_validator("comment")
    @classmethod
    def check_comment(cls, v: str) -> str:
        if _XSS_OR_BIDI_RE.search(v):
            raise ValueError("Comment contains disallowed markup or control characters.")
        return v


class OrderActionReasonRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    reason: str = Field(..., min_length=5, max_length=300)

    @field_validator("reason")
    @classmethod
    def check_reason(cls, v: str) -> str:
        if _XSS_OR_BIDI_RE.search(v):
            raise ValueError("Reason contains disallowed markup or control characters.")
        return v


@router.get("/api/products/{product_id}/reviews")
async def list_product_reviews(
    request: Request,
    product_id: str = Path(..., pattern=_PROD_ID_RE),
    limit: int = Query(default=20, ge=1, le=50),
) -> Dict[str, Any]:
    """Rate-limited public endpoint returning verified-buyer reviews and server-computed ratings."""
    check_rate_limit(f"reviews_read:{get_client_ip(request)}", max_requests=60, window_seconds=60)
    db = get_db()
    agg = await db["product_reviews"].aggregate(
        [
            {"$match": {"product_id": product_id}},
            {"$group": {"_id": "$product_id", "avg": {"$avg": "$rating"}, "count": {"$sum": 1}}},
        ]
    ).to_list(length=1)

    avg_rating = round(float(agg[0]["avg"]), 2) if agg and agg[0].get("avg") is not None else 0.0
    review_count = int(agg[0]["count"]) if agg else 0

    docs = (
        await db["product_reviews"]
        .find({"product_id": product_id})
        .sort("created_at", DESCENDING)
        .limit(limit)
        .to_list(length=limit)
    )
    reviews = [
        {
            "review_id": str(d["_id"]),
            "buyer_name": str(d.get("buyer_name", "Verified Buyer"))[:80],
            "rating": int(d.get("rating", 5)),
            "comment": str(d.get("comment", "")),
            "verified_purchase": True,
            "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else "",
        }
        for d in docs
    ]
    return {"product_id": product_id, "avg_rating": avg_rating, "review_count": review_count, "reviews": reviews}


@router.post("/api/products/{product_id}/reviews", status_code=status.HTTP_201_CREATED)
async def create_verified_review(
    payload: ReviewCreateRequest,
    product_id: str = Path(..., pattern=_PROD_ID_RE),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Verified-purchase review creation (prevents fake review bombing)."""
    uid = str(user["_id"])
    check_rate_limit(f"review_create:{uid}", max_requests=10, window_seconds=300)
    db = get_db()

    purchased = await db["orders"].find_one(
        {
            "buyer_user_id": uid,
            "product_id": product_id,
            "status": {"$nin": ["cancelled", "rejected"]},
            "payment_status": {"$ne": "pending_payment"},
        },
        {"_id": 1},
    )
    if purchased is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only verified buyers who ordered this product can submit a review.",
        )

    now = datetime.now(timezone.utc)
    review_id = f"rev_{uuid.uuid4().hex[:14]}"
    doc = {
        "_id": review_id,
        "product_id": product_id,
        "buyer_user_id": uid,
        "buyer_name": str(user.get("full_name", "Verified Buyer"))[:80],
        "rating": payload.rating,
        "comment": payload.comment,
        "verified_purchase": True,
        "created_at": now,
    }
    try:
        await db["product_reviews"].insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You have already submitted a review for this product.",
        )

    return {
        "review_id": review_id,
        "product_id": product_id,
        "rating": payload.rating,
        "comment": payload.comment,
        "verified_purchase": True,
        "created_at": now.isoformat(),
    }


@router.get("/api/orders/{order_id}/tracking")
async def get_order_tracking(
    order_id: str = Path(..., pattern=_ORDER_ID_RE),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    """Returns Flipkart-style live tracking timeline strictly scoped to the order owner."""
    uid = str(user["_id"])
    check_rate_limit(f"order_track:{uid}", max_requests=60, window_seconds=60)
    role = str(user.get("role"))
    db = get_db()

    order = await db["orders"].find_one({"_id": order_id})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if role == "buyer" and str(order.get("buyer_user_id")) != uid:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this order.")
    if role == "artisan":
        artisan = await db["artisans"].find_one({"user_id": uid}, {"_id": 1})
        if artisan is None or str(order.get("artisan_id")) != str(artisan["_id"]):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied to this order.")

    current_status = str(order.get("status", "confirmed_pending_dispatch"))
    stage_keys = [k for k, _, _ in _STAGE_ORDER]
    if current_status in stage_keys:
        active_idx = stage_keys.index(current_status)
    elif current_status == "return_requested":
        active_idx = len(stage_keys) - 1
    else:
        # Cancelled orders keep confirmed stage true if created, without falsely marking shipped/delivered
        active_idx = 0

    timeline = []
    for idx, (key, title, desc) in enumerate(_STAGE_ORDER):
        ts = order.get(f"{key}_at") or (order.get("created_at") if idx == 0 else None)
        completed = (active_idx >= idx) if current_status != "cancelled" else (ts is not None)
        timeline.append(
            {
                "stage": key,
                "title": title,
                "description": desc,
                "completed": completed,
                "timestamp": ts.isoformat() if isinstance(ts, datetime) else None,
            }
        )

    return {
        "order_id": order_id,
        "product_title": order.get("product_title"),
        "artisan_name": order.get("artisan_name"),
        "status": current_status,
        "cancel_reason": order.get("cancel_reason"),
        "return_reason": order.get("return_reason"),
        "packing_seal_verified": bool(order.get("packing_seal_code") or order.get("packing_seal_hmac")),
        "packing_seal_code": order.get("packing_seal_code") or order.get("packing_seal_hmac"),
        "courier_awb": order.get("courier_awb"),
        "shipping_city": order.get("shipping_city"),
        "shipping_country": order.get("shipping_country"),
        "escrow_status": order.get("escrow_status") or order.get("settlement_status") or ("eligible_for_payout" if current_status == "delivered" else "escrow_held"),
        "settlement_status": order.get("settlement_status"),
        "pfms_utr": order.get("pfms_utr"),
        "refund_ref": order.get("refund_ref"),
        "can_cancel": current_status in ("confirmed_pending_dispatch", "packed") and str(order.get("settlement_status") or "") not in ("settled", "refunded"),
        "can_return": current_status == "delivered" and str(order.get("settlement_status") or "") not in ("settled", "refunded") and order.get("dispute_resolved_at") is None,
        "timeline": timeline,
    }


@router.post("/api/orders/{order_id}/cancel")
async def cancel_my_order(
    payload: OrderActionReasonRequest,
    order_id: str = Path(..., pattern=_ORDER_ID_RE),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Atomic TOCTOU-safe cancellation allowed ONLY before shipment."""
    uid = str(user["_id"])
    check_rate_limit(f"order_cancel:{uid}", max_requests=10, window_seconds=60)
    db = get_db()
    now = datetime.now(timezone.utc)

    res = await db["orders"].update_one(
        {
            "_id": order_id,
            "buyer_user_id": uid,
            "status": {"$in": ["confirmed_pending_dispatch", "packed"]},
            "settlement_status": {"$nin": ["settled", "refunded"]},
        },
        {
            "$set": {
                "status": "cancelled",
                "escrow_status": "cancelled",
                "cancel_reason": payload.reason,
                "cancelled_at": now,
                "updated_at": now,
            }
        },
    )
    if res.modified_count == 0:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order cannot be cancelled (not found, not owned by you, or already shipped/cancelled).",
        )

    # Invalidate any open payment intents so a cancelled order can never be confirmed later
    await db["payment_intents"].update_many(
        {"order_id": order_id, "buyer_user_id": uid, "used": False},
        {"$set": {"used": True, "used_at": now, "invalidated_reason": "order_cancelled"}},
    )
    # Mark paid / test-paid orders for explicit refund tracking (no silent lost-money state)
    await db["orders"].update_one(
        {"_id": order_id, "buyer_user_id": uid, "payment_status": "paid"},
        {"$set": {"payment_status": "refund_pending", "escrow_status": "disputed", "refund_requested_at": now}},
    )
    await db["orders"].update_one(
        {"_id": order_id, "buyer_user_id": uid, "payment_status": "simulated_test_paid"},
        {"$set": {"payment_status": "test_refund_pending", "escrow_status": "disputed", "refund_requested_at": now}},
    )

    await append_audit_event(
        event_type="ORDER_CANCELLED_BY_BUYER",
        entity_type="order",
        entity_id=order_id,
        actor_user_id=uid,
        metadata={"reason": payload.reason},
    )
    return {"order_id": order_id, "status": "cancelled", "cancelled_at": now.isoformat()}


@router.post("/api/orders/{order_id}/return")
async def request_order_return(
    payload: OrderActionReasonRequest,
    order_id: str = Path(..., pattern=_ORDER_ID_RE),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Atomic return request allowed ONLY within 7 days of delivery."""
    uid = str(user["_id"])
    check_rate_limit(f"order_return:{uid}", max_requests=10, window_seconds=60)
    db = get_db()

    order = await db["orders"].find_one({"_id": order_id, "buyer_user_id": uid})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    if str(order.get("settlement_status") or "") in ("settled", "refunded"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order settlement is already finalized (DBT settled or refunded); return is closed.",
        )

    if order.get("dispute_resolved_at") is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A District Officer has already resolved the dispute for this order.",
        )

    if order.get("status") != "delivered":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Return requests can only be submitted after delivery.",
        )

    now = datetime.now(timezone.utc)
    delivered_at: Optional[datetime] = order.get("delivered_at") or order.get("updated_at")
    if isinstance(delivered_at, datetime):
        deliv_utc = delivered_at if delivered_at.tzinfo else delivered_at.replace(tzinfo=timezone.utc)
        if now - deliv_utc > timedelta(days=_RETURN_WINDOW_DAYS):
            raise HTTPException(
                status_code=status.HTTP_410_GONE,
                detail=f"The {_RETURN_WINDOW_DAYS}-day return window for this order has expired.",
            )

    res = await db["orders"].update_one(
        {
            "_id": order_id,
            "buyer_user_id": uid,
            "status": "delivered",
            "settlement_status": {"$nin": ["settled", "refunded"]},
            "dispute_resolved_at": {"$exists": False},
        },
        {
            "$set": {
                "status": "return_requested",
                "escrow_status": "disputed",
                "return_reason": payload.reason,
                "return_requested_at": now,
                "updated_at": now,
            }
        },
    )
    if res.modified_count == 0:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Return already requested.")

    await append_audit_event(
        event_type="ORDER_RETURN_REQUESTED",
        entity_type="order",
        entity_id=order_id,
        actor_user_id=uid,
        metadata={"reason": payload.reason},
    )
    return {"order_id": order_id, "status": "return_requested", "return_requested_at": now.isoformat()}
