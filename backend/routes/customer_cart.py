"""Server-Side Persistent Cart & Wishlist Routes (Red-Team Audited, Atomic & Anti-Tamper).

Security Guarantees:
- Strict RBAC (`require_roles("buyer")`) + Anti-IDOR (`user_id == str(user["_id"])`).
- Zero Client-Price Trust: subtotals & unit prices are ALWAYS recomputed from live MongoDB `products` using
  finite-checked `Decimal` (`_safe_decimal` prevents NaN/Inf/None crashes).
- Atomic Cap Enforcement: uses conditional MongoDB updates (`$expr: {"$lt": [{"$size": ...}, MAX]}`) to eliminate
  TOCTOU races on cart (max 25) and wishlist (max 50) limits.
- Rate-limited on EVERY read and write endpoint.
"""

from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pydantic import BaseModel, ConfigDict, Field

from core.security import check_rate_limit, require_roles
from db.mongo import get_db

router = APIRouter(prefix="/api/customer", tags=["Customer Cart & Wishlist"])

_PROD_ID_PATTERN = r"^[A-Za-z0-9_-]{6,64}$"
_MAX_CART_ITEMS = 25
_MAX_WISHLIST_ITEMS = 50


def _safe_decimal(raw: Any) -> Optional[Decimal]:
    if raw is None or isinstance(raw, bool):
        return None
    try:
        d = Decimal(str(raw))
        return d if d.is_finite() and d > Decimal("0") else None
    except (InvalidOperation, ValueError, TypeError):
        return None


def _to_inr(val: Decimal) -> float:
    return float(val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


class CartItemUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    product_id: str = Field(..., pattern=_PROD_ID_PATTERN)
    quantity: int = Field(..., ge=1, le=500)


@router.get("/cart")
async def get_my_cart(
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Returns hydrated live cart with server-authoritative finite Decimal totals."""
    uid = str(user["_id"])
    check_rate_limit(f"cart_read:{uid}", max_requests=60, window_seconds=60)
    db = get_db()
    cart_doc = await db["user_carts"].find_one({"user_id": uid})
    raw_items: List[Dict[str, Any]] = list((cart_doc or {}).get("items") or [])[:_MAX_CART_ITEMS]
    if not raw_items:
        return {"items": [], "item_count": 0, "subtotal_inr": 0.0}

    product_ids = [str(i["product_id"]) for i in raw_items if i.get("product_id")]
    prod_cursor = db["products"].find({"_id": {"$in": product_ids}, "status": "active"})
    prod_map = {str(p["_id"]): p for p in await prod_cursor.to_list(length=_MAX_CART_ITEMS)}

    hydrated: List[Dict[str, Any]] = []
    subtotal = Decimal("0.00")
    total_qty = 0

    for entry in raw_items:
        pid = str(entry.get("product_id", ""))
        prod = prod_map.get(pid)
        if not prod:
            continue
        unit_price = _safe_decimal(prod.get("unit_price_inr"))
        if unit_price is None:
            continue
        min_qty = max(1, int(prod.get("min_order_qty", 1) or 1))
        qty = max(min_qty, min(500, int(entry.get("quantity", 1) or 1)))
        line_total = unit_price * Decimal(qty)
        subtotal += line_total
        total_qty += qty
        hydrated.append(
            {
                "product_id": pid,
                "title_en": prod.get("title_en"),
                "title_hi": prod.get("title_hi"),
                "artisan_name": prod.get("artisan_name"),
                "district_id": prod.get("district_id"),
                "image_url": (prod.get("image_urls") or [None])[0],
                "unit_price_inr": _to_inr(unit_price),
                "min_order_qty": min_qty,
                "quantity": qty,
                "line_total_inr": _to_inr(line_total),
            }
        )

    return {
        "items": hydrated,
        "item_count": total_qty,
        "subtotal_inr": _to_inr(subtotal),
    }


@router.post("/cart/items")
async def upsert_cart_item(
    payload: CartItemUpsertRequest,
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Atomic cart upsert: updates existing item in-place OR pushes new item only if size < 25."""
    uid = str(user["_id"])
    check_rate_limit(f"cart_write:{uid}", max_requests=40, window_seconds=60)
    db = get_db()

    product = await db["products"].find_one({"_id": payload.product_id, "status": "active"})
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active product not found.")

    min_qty = max(1, int(product.get("min_order_qty", 1) or 1))
    if payload.quantity < min_qty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum order quantity for this craft is {min_qty}.",
        )

    now = datetime.now(timezone.utc)
    # 1. Ensure cart document exists atomically
    await db["user_carts"].update_one(
        {"user_id": uid},
        {"$setOnInsert": {"user_id": uid, "items": [], "created_at": now, "updated_at": now}},
        upsert=True,
    )

    # 2. Try atomic in-place update if product is already in cart
    updated = await db["user_carts"].update_one(
        {"user_id": uid, "items.product_id": payload.product_id},
        {"$set": {"items.$.quantity": payload.quantity, "items.$.updated_at": now, "updated_at": now}},
    )

    # 3. Otherwise atomically push ONLY if current cart size < _MAX_CART_ITEMS (TOCTOU-safe!)
    if updated.matched_count == 0:
        pushed = await db["user_carts"].update_one(
            {
                "user_id": uid,
                "items.product_id": {"$ne": payload.product_id},
                "$expr": {"$lt": [{"$size": "$items"}, _MAX_CART_ITEMS]},
            },
            {
                "$push": {
                    "items": {"product_id": payload.product_id, "quantity": payload.quantity, "updated_at": now}
                },
                "$set": {"updated_at": now},
            },
        )
        if pushed.modified_count == 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cart cannot hold more than {_MAX_CART_ITEMS} distinct crafts.",
            )

    return await get_my_cart(user)


@router.delete("/cart/items/{product_id}")
async def remove_cart_item(
    product_id: str = Path(..., pattern=_PROD_ID_PATTERN),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    uid = str(user["_id"])
    check_rate_limit(f"cart_write:{uid}", max_requests=40, window_seconds=60)
    db = get_db()
    await db["user_carts"].update_one(
        {"user_id": uid},
        {"$pull": {"items": {"product_id": product_id}}, "$set": {"updated_at": datetime.now(timezone.utc)}},
    )
    return await get_my_cart(user)


@router.delete("/cart")
async def clear_my_cart(
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, str]:
    uid = str(user["_id"])
    check_rate_limit(f"cart_write:{uid}", max_requests=20, window_seconds=60)
    db = get_db()
    await db["user_carts"].update_one(
        {"user_id": uid},
        {"$set": {"items": [], "updated_at": datetime.now(timezone.utc)}},
    )
    return {"status": "cleared"}


@router.get("/wishlist")
async def get_my_wishlist(
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> List[Dict[str, Any]]:
    uid = str(user["_id"])
    check_rate_limit(f"wish_read:{uid}", max_requests=60, window_seconds=60)
    db = get_db()
    doc = await db["user_wishlists"].find_one({"user_id": uid})
    product_ids: List[str] = list((doc or {}).get("product_ids") or [])[:_MAX_WISHLIST_ITEMS]
    if not product_ids:
        return []
    cursor = db["products"].find({"_id": {"$in": product_ids}, "status": "active"})
    prods = await cursor.to_list(length=_MAX_WISHLIST_ITEMS)
    out: List[Dict[str, Any]] = []
    for p in prods:
        price = _safe_decimal(p.get("unit_price_inr"))
        if price is None:
            continue
        out.append(
            {
                "product_id": str(p["_id"]),
                "title_en": p.get("title_en"),
                "artisan_name": p.get("artisan_name"),
                "district_id": p.get("district_id"),
                "unit_price_inr": _to_inr(price),
                "image_url": (p.get("image_urls") or [None])[0],
            }
        )
    return out


@router.post("/wishlist/{product_id}")
async def add_to_wishlist(
    product_id: str = Path(..., pattern=_PROD_ID_PATTERN),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Atomic wishlist add enforcing max 50 items without TOCTOU race."""
    uid = str(user["_id"])
    check_rate_limit(f"wish_write:{uid}", max_requests=40, window_seconds=60)
    db = get_db()

    exists = await db["products"].find_one({"_id": product_id, "status": "active"}, {"_id": 1})
    if exists is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active product not found.")

    now = datetime.now(timezone.utc)
    await db["user_wishlists"].update_one(
        {"user_id": uid},
        {"$setOnInsert": {"user_id": uid, "product_ids": [], "created_at": now, "updated_at": now}},
        upsert=True,
    )

    res = await db["user_wishlists"].update_one(
        {
            "user_id": uid,
            "$or": [
                {"product_ids": product_id},
                {"$expr": {"$lt": [{"$size": "$product_ids"}, _MAX_WISHLIST_ITEMS]}},
            ],
        },
        {"$addToSet": {"product_ids": product_id}, "$set": {"updated_at": now}},
    )
    if res.matched_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Wishlist limit of {_MAX_WISHLIST_ITEMS} items reached.",
        )

    return {"status": "saved", "product_id": product_id}


@router.delete("/wishlist/{product_id}")
async def remove_from_wishlist(
    product_id: str = Path(..., pattern=_PROD_ID_PATTERN),
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, str]:
    uid = str(user["_id"])
    check_rate_limit(f"wish_write:{uid}", max_requests=40, window_seconds=60)
    db = get_db()
    await db["user_wishlists"].update_one(
        {"user_id": uid},
        {"$pull": {"product_ids": product_id}, "$set": {"updated_at": datetime.now(timezone.utc)}},
    )
    return {"status": "removed", "product_id": product_id}
