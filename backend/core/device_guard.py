"""
ODOP Bharat Cursor-Style Anti-Abuse Device Lockout & Trust Guard.
- Computes privacy-preserving salted HMAC-SHA256 device_hash from X-Device-ID + direct socket IP.
- Blocks multi-account farming (>2 distinct accounts on same device) and repeated abuse (>=3 violations).
- Once blocked, ALL login/register/OTP attempts from that device return 403 DEVICE_BLOCKED until
  the user submits a Help Center appeal and an ODOP District Officer approves reactivation.
- Pre-provisioned District Officers (@odopbharat.gov.in) remain able to sign in so officers can
  always access the Officer Console to review and approve unblock appeals.
"""

import hashlib
import hmac
import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, Request, status

from config import get_settings
from core.security import get_client_ip
from db.mongo import get_db

_DEVICE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{16,128}$")
_OFFICIAL_OFFICER_DOMAIN = "odopbharat.gov.in"
_DEFAULT_MAX_ACCOUNTS_PER_DEVICE = 2
_MAX_VIOLATIONS_BEFORE_BLOCK = 3

DEVICE_BLOCKED_DETAIL = (
    "DEVICE_BLOCKED: This device has been blocked due to suspicious multi-account activity. "
    "Please submit an unblock appeal in Help Center — only an ODOP District Officer can approve reactivation."
)


def extract_ip_hash(request: Request) -> str:
    settings = get_settings()
    client_ip = get_client_ip(request)
    return hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        f"odop-ip-v1:{client_ip}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:32]


def extract_device_hash(request: Request) -> str:
    """Computes a salted HMAC-SHA256 device identifier (never stores raw device fingerprint or raw IP)."""
    settings = get_settings()
    raw_header = (request.headers.get("x-device-id") or "").strip()
    client_ip = get_client_ip(request)
    if raw_header and _DEVICE_ID_RE.match(raw_header):
        material = f"odop-dev-v1:{raw_header}"
    else:
        ua = (request.headers.get("user-agent") or "unknown")[:160]
        material = f"odop-dev-fallback-v1:{client_ip}:{ua}"
    return hmac.new(
        settings.JWT_SECRET.encode("utf-8"),
        material.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()[:40]


def _is_official_officer_email(email_norm: str) -> bool:
    return bool(email_norm) and email_norm.strip().lower().endswith(f"@{_OFFICIAL_OFFICER_DOMAIN}")


async def enforce_device_not_blocked(request: Request, *, email_norm: str = "") -> str:
    """Returns device_hash if active; raises 403 DEVICE_BLOCKED if device is currently locked."""
    device_hash = extract_device_hash(request)
    if _is_official_officer_email(email_norm):
        return device_hash

    ip_hash = extract_ip_hash(request)
    db = get_db()
    doc = await db["device_registry"].find_one(
        {"$or": [{"device_hash": device_hash}, {"blocked_ip_hash": ip_hash}], "status": "blocked"}
    )
    if doc is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=DEVICE_BLOCKED_DETAIL,
        )
    return device_hash


async def record_device_registration_attempt(
    device_hash: str,
    email_norm: str,
    *,
    ip_hash: Optional[str] = None,
    violation_reason: Optional[str] = None,
) -> None:
    """
    Tracks distinct accounts registered/attempted on a device.
    Auto-blocks the device if distinct accounts exceed max_allowed_accounts (default 2)
    or if repeated anti-fraud violations reach 3.
    """
    if _is_official_officer_email(email_norm):
        return

    db = get_db()
    now = datetime.now(timezone.utc)
    update_doc = {
        "$setOnInsert": {
            "device_hash": device_hash,
            "status": "active",
            "max_allowed_accounts": _DEFAULT_MAX_ACCOUNTS_PER_DEVICE,
            "created_at": now,
        },
        "$set": {"last_seen_at": now},
        "$addToSet": {"known_emails": email_norm},
    }
    if violation_reason:
        update_doc["$inc"] = {"violation_count": 1}
        update_doc["$set"]["last_violation_reason"] = violation_reason

    await db["device_registry"].update_one({"device_hash": device_hash}, update_doc, upsert=True)
    doc = await db["device_registry"].find_one({"device_hash": device_hash})
    if not doc:
        return

    known_emails = doc.get("known_emails") or []
    max_allowed = int(doc.get("max_allowed_accounts", _DEFAULT_MAX_ACCOUNTS_PER_DEVICE))
    violations = int(doc.get("violation_count", 0))

    should_block = False
    reason = ""
    if len(known_emails) > max_allowed:
        should_block = True
        reason = f"Multi-account farming detected ({len(known_emails)} distinct accounts attempted on same device; limit={max_allowed})."
    elif violations >= _MAX_VIOLATIONS_BEFORE_BLOCK:
        should_block = True
        reason = f"Repeated anti-fraud violations ({violations} strikes: {violation_reason or 'abuse'})."

    if should_block:
        await db["device_registry"].update_one(
            {"device_hash": device_hash},
            {
                "$set": {
                    "status": "blocked",
                    "blocked_ip_hash": ip_hash,
                    "blocked_at": now,
                    "block_reason": reason,
                    "updated_at": now,
                }
            },
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=DEVICE_BLOCKED_DETAIL,
        )
