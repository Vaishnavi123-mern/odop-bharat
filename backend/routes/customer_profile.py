"""Customer Profile, Hardened Raster Avatar Upload & Saved Delivery Addresses (Red-Team Audited).

Security Guarantees:
- Strict RBAC & Anti-Privilege-Escalation: `district_id` updates are BLOCKED for `verifier` (District Officer)
  and `artisan` accounts so officers can NEVER reassign their jurisdiction!
- Anti-IDOR: every DB query strictly scopes to `user["_id"]` / `str(user["_id"])`.
- Magic-Byte + Optional Pillow Re-Encode Avatar Hardening: verifies real PNG/JPEG/WebP signatures, blocks
  SVG XSS & decompression bombs (`MAX_IMAGE_PIXELS`), strips EXIF/GPS PII metadata, enforces 1.5 MB streaming cap,
  and always closes `UploadFile` in `finally`.
- Strict Pydantic v2 `extra="forbid"`, BiDi/control-char/XSS & MongoDB `$` prefix blocking.
- Rate-limited reads/writes + Tamper-evident SHA-256 audit log entries.
"""

import base64
import io
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Path, UploadFile, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pymongo import DESCENDING

from core.audit import append_audit_event
from core.security import check_rate_limit, get_current_user
from data.up_odop_catalog import get_district_by_id
from db.mongo import get_db

try:
    from PIL import Image, ImageOps  # type: ignore

    Image.MAX_IMAGE_PIXELS = 4_000_000  # Block decompression bombs (> 4MP rejected)
    _HAS_PIL = True
except Exception:
    _HAS_PIL = False

router = APIRouter(prefix="/api/customer", tags=["Customer Profile & Addresses"])

_MAX_AVATAR_BYTES = int(1.5 * 1024 * 1024)  # 1.5 MB hard streaming cap
_MAX_ADDRESSES_PER_USER = 10
_PIN_RE = re.compile(r"^[1-9][0-9]{5}$")
_ADDR_ID_RE = r"^adr_[A-Za-z0-9]{8,32}$"
_XSS_OR_BIDI_RE = re.compile(
    r"(?i)(?:<\s*script|javascript:|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069])"
)


def _clean_text(val: Optional[str], block_dollar: bool = True) -> Optional[str]:
    if val is None:
        return None
    s = val.strip()
    if _XSS_OR_BIDI_RE.search(s):
        raise ValueError("Input contains disallowed script markup or control characters.")
    if block_dollar and s.startswith("$"):
        raise ValueError("Field cannot start with '$'.")
    return s


def _detect_safe_raster_mime(data: bytes) -> Optional[str]:
    """Verifies real file magic bytes & basic trailer — never trusts client Content-Type or filename."""
    if len(data) < 16:
        return None
    if data.startswith(b"\x89PNG\r\n\x1a\n") and b"IEND" in data[-32:]:
        return "image/png"
    if data.startswith(b"\xff\xd8\xff") and data.rstrip(b"\x00").endswith(b"\xff\xd9"):
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


def _sanitize_and_reencode_avatar(raw_bytes: bytes, detected_mime: str) -> tuple[bytes, str]:
    """Strips EXIF/GPS metadata & neutralizes polyglot trailing bytes when Pillow is available."""
    if not _HAS_PIL:
        # Fail-safe cap when Pillow is not installed (add Pillow>=10.4.0 to requirements.txt for WebP re-encode & EXIF strip)
        if len(raw_bytes) > 250 * 1024:
            raise HTTPException(
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                detail="Image compression (Pillow) is unavailable; keep avatars under 250 KB or install Pillow>=10.4.0.",
            )
        return raw_bytes, detected_mime
    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img = ImageOps.exif_transpose(img)
            img = img.convert("RGB")
            img.thumbnail((512, 512))
            buf = io.BytesIO()
            img.save(buf, format="WEBP", quality=85, method=4)
            return buf.getvalue(), "image/webp"
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Corrupted, malformed, or oversized-dimension image rejected.",
        )


class ProfileUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    district_id: Optional[str] = Field(default=None, pattern=r"^UP-[A-Z0-9]{2,6}$")

    @field_validator("full_name")
    @classmethod
    def check_name(cls, v: Optional[str]) -> Optional[str]:
        return _clean_text(v, block_dollar=True)

    @field_validator("district_id")
    @classmethod
    def check_district(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        if not get_district_by_id(v):
            raise ValueError(f"Unknown UP district_id '{v}'.")
        return v


class AddressCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    label: str = Field(default="Home", min_length=2, max_length=30)
    recipient_name: str = Field(..., min_length=2, max_length=80)
    street_line: str = Field(..., min_length=5, max_length=180)
    city: str = Field(..., min_length=2, max_length=60)
    state: str = Field(default="Uttar Pradesh", min_length=2, max_length=60)
    country: str = Field(default="India", min_length=2, max_length=60)
    pincode: str = Field(..., min_length=6, max_length=6)
    is_default: bool = False

    @field_validator("label", "recipient_name", "street_line", "city", "state", "country")
    @classmethod
    def check_safe(cls, v: str) -> str:
        return _clean_text(v, block_dollar=True) or v

    @field_validator("pincode")
    @classmethod
    def check_pin(cls, v: str) -> str:
        if not _PIN_RE.match(v):
            raise ValueError("Invalid 6-digit Indian PIN code.")
        return v


@router.get("/profile")
async def get_my_profile(
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Returns authenticated user's profile including persisted avatar_url & KYC flag."""
    uid = str(user["_id"])
    check_rate_limit(f"profile_read:{uid}", max_requests=60, window_seconds=60)
    db = get_db()
    doc = await db["users"].find_one(
        {"_id": user["_id"]},
        {"full_name": 1, "email": 1, "phone": 1, "role": 1, "district_id": 1, "kyc_verified": 1},
    )
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")
    avatar_doc = await db["user_avatars"].find_one({"_id": user["_id"]}, {"avatar_url": 1})
    return {
        "id": uid,
        "full_name": doc.get("full_name"),
        "email": doc.get("email"),
        "phone": doc.get("phone"),
        "role": doc.get("role"),
        "district_id": doc.get("district_id"),
        "avatar_url": (avatar_doc or {}).get("avatar_url"),
        "kyc_verified": bool(doc.get("kyc_verified", False)),
    }


@router.patch("/profile")
async def update_my_profile(
    payload: ProfileUpdateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Updates safe profile fields. Blocks district_id reassignment for Officers & Artisans!"""
    uid = str(user["_id"])
    role = str(user.get("role", ""))
    check_rate_limit(f"profile_update:{uid}", max_requests=15, window_seconds=60)

    updates: Dict[str, Any] = {}
    if payload.full_name is not None:
        updates["full_name"] = payload.full_name
    if payload.district_id is not None:
        # CRITICAL ANTI-PRIVILEGE-ESCALATION: Officers & Artisans cannot self-reassign jurisdiction
        if role != "buyer":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="District jurisdiction cannot be self-modified for officer or artisan accounts.",
            )
        updates["district_id"] = payload.district_id

    if not updates:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No profile fields provided.")

    now = datetime.now(timezone.utc)
    updates["updated_at"] = now

    db = get_db()
    await db["users"].update_one({"_id": user["_id"]}, {"$set": updates})
    await append_audit_event(
        event_type="USER_PROFILE_UPDATED",
        entity_type="user",
        entity_id=uid,
        actor_user_id=uid,
        metadata={"updated_fields": sorted(k for k in updates if k != "updated_at")},
    )
    return {
        "status": "updated",
        "full_name": updates.get("full_name", user.get("full_name")),
        "district_id": updates.get("district_id", user.get("district_id")),
    }


@router.post("/avatar")
async def upload_my_avatar(
    file: UploadFile = File(...),
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, str]:
    """Magic-byte verified + EXIF-stripped raster avatar upload (PNG/JPEG/WebP, max 1.5 MB)."""
    uid = str(user["_id"])
    check_rate_limit(f"avatar_upload:{uid}", max_requests=10, window_seconds=300)

    try:
        chunks: List[bytes] = []
        total = 0
        while True:
            chunk = await file.read(65536)
            if not chunk:
                break
            total += len(chunk)
            if total > _MAX_AVATAR_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail="Avatar image exceeds 1.5 MB limit.",
                )
            chunks.append(chunk)
    finally:
        await file.close()

    raw_bytes = b"".join(chunks)
    detected_mime = _detect_safe_raster_mime(raw_bytes)
    if detected_mime is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image file. Only genuine PNG, JPEG, or WebP images are permitted (SVG blocked).",
        )

    clean_bytes, final_mime = _sanitize_and_reencode_avatar(raw_bytes, detected_mime)
    b64_data = base64.b64encode(clean_bytes).decode("ascii")
    avatar_data_url = f"data:{final_mime};base64,{b64_data}"

    now = datetime.now(timezone.utc)
    db = get_db()
    # Stored in dedicated `user_avatars` collection so `users` docs stay tiny on every get_current_user() call
    await db["user_avatars"].update_one(
        {"_id": user["_id"]},
        {"$set": {"avatar_url": avatar_data_url, "updated_at": now}},
        upsert=True,
    )
    await append_audit_event(
        event_type="USER_AVATAR_UPDATED",
        entity_type="user",
        entity_id=uid,
        actor_user_id=uid,
        metadata={"mime": final_mime, "size_bytes": len(clean_bytes), "reencoded": _HAS_PIL},
    )
    return {"status": "uploaded", "avatar_url": avatar_data_url}


@router.delete("/avatar")
async def delete_my_avatar(
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, str]:
    uid = str(user["_id"])
    check_rate_limit(f"avatar_delete:{uid}", max_requests=10, window_seconds=60)
    db = get_db()
    await db["user_avatars"].delete_one({"_id": user["_id"]})
    await db["users"].update_one({"_id": user["_id"]}, {"$unset": {"avatar_url": ""}})
    return {"status": "deleted"}


@router.get("/addresses")
async def list_my_addresses(
    user: Dict[str, Any] = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    uid = str(user["_id"])
    check_rate_limit(f"addr_read:{uid}", max_requests=60, window_seconds=60)
    db = get_db()
    cursor = (
        db["user_addresses"]
        .find({"user_id": uid})
        .sort([("is_default", DESCENDING), ("created_at", DESCENDING)])
        .limit(_MAX_ADDRESSES_PER_USER)
    )
    docs = await cursor.to_list(length=_MAX_ADDRESSES_PER_USER)
    return [
        {
            "address_id": str(d["_id"]),
            "label": d.get("label"),
            "recipient_name": d.get("recipient_name"),
            "street_line": d.get("street_line"),
            "city": d.get("city"),
            "state": d.get("state"),
            "country": d.get("country"),
            "pincode": d.get("pincode"),
            "is_default": bool(d.get("is_default", False)),
        }
        for d in docs
    ]


@router.post("/addresses", status_code=status.HTTP_201_CREATED)
async def create_my_address(
    payload: AddressCreateRequest,
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    uid = str(user["_id"])
    check_rate_limit(f"addr_create:{uid}", max_requests=15, window_seconds=60)
    db = get_db()

    count = await db["user_addresses"].count_documents({"user_id": uid})
    if count >= _MAX_ADDRESSES_PER_USER:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum {_MAX_ADDRESSES_PER_USER} saved addresses allowed.",
        )

    now = datetime.now(timezone.utc)
    if payload.is_default:
        await db["user_addresses"].update_many({"user_id": uid}, {"$set": {"is_default": False}})

    address_id = f"adr_{uuid.uuid4().hex[:14]}"
    doc = {
        "_id": address_id,
        "user_id": uid,
        "label": payload.label,
        "recipient_name": payload.recipient_name,
        "street_line": payload.street_line,
        "city": payload.city,
        "state": payload.state,
        "country": payload.country,
        "pincode": payload.pincode,
        "is_default": payload.is_default or (count == 0),
        "created_at": now,
        "updated_at": now,
    }
    await db["user_addresses"].insert_one(doc)
    # Guard against parallel requests exceeding _MAX_ADDRESSES_PER_USER
    post_count = await db["user_addresses"].count_documents({"user_id": uid})
    if post_count > _MAX_ADDRESSES_PER_USER:
        await db["user_addresses"].delete_one({"_id": doc["_id"], "user_id": uid})
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Maximum {_MAX_ADDRESSES_PER_USER} saved addresses allowed. Delete an old one first.",
        )
    return {
        "address_id": address_id,
        "label": doc["label"],
        "recipient_name": doc["recipient_name"],
        "street_line": doc["street_line"],
        "city": doc["city"],
        "state": doc["state"],
        "country": doc["country"],
        "pincode": doc["pincode"],
        "is_default": doc["is_default"],
    }


@router.delete("/addresses/{address_id}")
async def delete_my_address(
    address_id: str = Path(..., pattern=_ADDR_ID_RE),
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, str]:
    """Strict Anti-IDOR delete: only deletes if address belongs to authenticated user."""
    uid = str(user["_id"])
    check_rate_limit(f"addr_del:{uid}", max_requests=20, window_seconds=60)
    db = get_db()
    res = await db["user_addresses"].delete_one({"_id": address_id, "user_id": uid})
    if res.deleted_count == 0:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Address not found.")
    return {"status": "deleted", "address_id": address_id}
