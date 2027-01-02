import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response, status
from pymongo import DESCENDING

from core.audit import append_audit_event
from core.security import check_rate_limit, require_roles
from db.mongo import get_db
from schemas.catalog import ProductCreateRequest, ProductPublic

router = APIRouter(prefix="/api/products", tags=["Products"])


def _to_public_product(doc: Dict[str, Any]) -> ProductPublic:
    created = doc.get("created_at")
    created_iso = created.isoformat() if isinstance(created, datetime) else str(created or "")
    return ProductPublic(
        product_id=str(doc["_id"]),
        artisan_id=str(doc["artisan_id"]),
        artisan_name=str(doc.get("artisan_name", "UP Artisan")),
        district_id=str(doc["district_id"]),
        title_en=str(doc["title_en"]),
        title_hi=doc.get("title_hi"),
        craft_category=str(doc["craft_category"]),
        gi_tag_name=doc.get("gi_tag_name"),
        description_en=str(doc["description_en"]),
        description_hi=doc.get("description_hi"),
        materials=list(doc.get("materials") or []),
        unit_price_inr=float(doc["unit_price_inr"]),
        min_order_qty=int(doc.get("min_order_qty", 1)),
        image_urls=list(doc.get("image_urls") or []),
        status=str(doc.get("status", "active")),
        created_at=created_iso,
    )


@router.post("", response_model=ProductPublic, status_code=status.HTTP_201_CREATED)
async def create_product(
    payload: ProductCreateRequest,
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> ProductPublic:
    check_rate_limit(f"product_create:{user['_id']}", max_requests=20, window_seconds=60)
    db = get_db()
    artisan = await db["artisans"].find_one({"user_id": user["_id"]})
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Artisan profile not found for this account.",
        )

    now = datetime.now(timezone.utc)
    product_id = f"prd_{uuid.uuid4().hex[:12]}"
    doc = {
        "_id": product_id,
        "artisan_id": artisan["_id"],
        "artisan_name": artisan.get("display_name") or user.get("full_name", "UP Artisan"),
        "district_id": payload.district_id,
        "title_en": payload.title_en,
        "title_hi": payload.title_hi,
        "craft_category": payload.craft_category,
        "gi_tag_name": payload.gi_tag_name,
        "description_en": payload.description_en,
        "description_hi": payload.description_hi,
        "materials": [m.strip() for m in payload.materials if m.strip()],
        "unit_price_inr": float(payload.unit_price_inr),
        "min_order_qty": int(payload.min_order_qty),
        "image_urls": payload.image_urls,
        "status": "active",
        "created_at": now,
        "updated_at": now,
    }
    await db["products"].insert_one(doc)
    await append_audit_event(
        event_type="PRODUCT_CREATED",
        entity_type="product",
        entity_id=product_id,
        actor_user_id=str(user["_id"]),
        metadata={"district_id": doc["district_id"], "craft_category": doc["craft_category"]},
    )
    return _to_public_product(doc)


@router.get("/mine", response_model=List[ProductPublic])
async def list_my_products(
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> List[ProductPublic]:
    db = get_db()
    artisan = await db["artisans"].find_one({"user_id": user["_id"]}, {"_id": 1})
    if artisan is None:
        return []
    cursor = db["products"].find({"artisan_id": artisan["_id"]}).sort("created_at", DESCENDING).limit(100)
    docs = await cursor.to_list(length=100)
    return [_to_public_product(d) for d in docs]


@router.get("", response_model=List[ProductPublic])
async def list_public_products(
    district_id: Optional[str] = Query(default=None, max_length=14, pattern=r"^[A-Za-z]{2}-[A-Za-z0-9]{2,10}$"),
    craft_category: Optional[str] = Query(default=None, max_length=80),
    limit: int = Query(default=24, ge=1, le=50),
) -> List[ProductPublic]:
    db = get_db()
    query: Dict[str, Any] = {"status": "active"}
    if district_id and district_id.strip():
        query["district_id"] = district_id.strip().upper()
    if craft_category and craft_category.strip():
        query["craft_category"] = craft_category.strip()

    cursor = db["products"].find(query).sort("created_at", DESCENDING).limit(limit)
    docs = await cursor.to_list(length=limit)
    return [_to_public_product(d) for d in docs]


@router.get("/media/{media_id}")
async def get_product_media(
    request: Request,
    media_id: str = Path(..., min_length=32, max_length=32, pattern=r"^[a-f0-9]{32}$"),
) -> Response:
    """Serves verified, EXIF-stripped artisan product images stored in MongoDB product_media."""
    client_ip = (request.client.host if request.client else "unknown") or "unknown"
    check_rate_limit(f"product_media_read:{client_ip}", max_requests=120, window_seconds=60)
    db = get_db()
    doc = await db["product_media"].find_one({"_id": media_id})
    if doc is None or not doc.get("data"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product image not found.")
    raw = bytes(doc["data"])
    mime = str(doc.get("content_type") or "image/webp")
    if mime not in ("image/webp", "image/jpeg", "image/png"):
        mime = "image/webp"
    return Response(
        content=raw,
        media_type=mime,
        headers={
            "Cache-Control": "public, max-age=31536000, immutable",
            "X-Content-Type-Options": "nosniff",
            "Cross-Origin-Resource-Policy": "cross-origin",
            "Content-Security-Policy": "sandbox",
        },
    )


@router.get("/{product_id}", response_model=ProductPublic)
async def get_public_product(
    product_id: str = Path(..., min_length=6, max_length=64, pattern=r"^[A-Za-z0-9_-]{6,64}$"),
) -> ProductPublic:
    db = get_db()
    doc = await db["products"].find_one({"_id": product_id, "status": "active"})
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    return _to_public_product(doc)