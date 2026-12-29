"""
ODOP Bharat Help Center Device Unblock Appeals & District Officer Approval Queue.
- Blocked users submit an unblock appeal via POST /api/help/device-appeal.
- Only pre-provisioned ODOP District Officers (role="verifier") can review & approve/reject
  appeals via GET /api/verifier/device-appeals and POST /api/verifier/device-appeals/{id}/decide.
"""

from datetime import datetime, timezone
from typing import Any, Dict, List, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Path, Request, status
from pydantic import BaseModel, ConfigDict, EmailStr, Field
from pymongo import DESCENDING, ReturnDocument

import re
from core.device_guard import extract_device_hash, extract_ip_hash
from core.email_guard import validate_real_email

_BIDI_CTRL_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]")
from core.security import check_rate_limit, get_client_ip, require_roles
from db.mongo import get_db

router = APIRouter(tags=["Help Center & Device Trust"])


class DeviceAppealCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    full_name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    reason: str = Field(..., min_length=10, max_length=600)


class DeviceAppealDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    decision: Literal["approved", "rejected"]
    officer_notes: str = Field(..., min_length=4, max_length=400)


@router.post("/api/help/device-appeal", status_code=status.HTTP_201_CREATED)
async def submit_device_appeal(
    payload: DeviceAppealCreateRequest,
    request: Request,
) -> Dict[str, Any]:
    """Allows a blocked device user to submit a Help Center unblock appeal for Officer review."""
    client_ip = get_client_ip(request)
    check_rate_limit(f"device_appeal:ip:{client_ip}", max_requests=5, window_seconds=600)

    await validate_real_email(payload.email, allow_officer_domain=True)
    device_hash = extract_device_hash(request)
    ip_hash = extract_ip_hash(request)
    db = get_db()
    device_doc = await db["device_registry"].find_one(
        {"$or": [{"device_hash": device_hash}, {"blocked_ip_hash": ip_hash}], "status": "blocked"}
    )
    if not device_doc or device_doc.get("status") != "blocked":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This device is not currently blocked.",
        )

    existing = await db["device_appeals"].find_one(
        {"device_hash": device_doc["device_hash"], "status": "pending_officer_review"},
        {"appeal_id": 1},
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An unblock appeal ({existing['appeal_id']}) is already pending District Officer review.",
        )

    now = datetime.now(timezone.utc)
    appeal_id = f"apl_{uuid4().hex[:16]}"
    appeal_doc = {
        "_id": appeal_id,
        "appeal_id": appeal_id,
        "device_hash": device_hash,
        "device_tag": f"DEV-{device_hash[:10].upper()}",
        "full_name": _BIDI_CTRL_RE.sub("", payload.full_name),
        "email": payload.email.strip().lower(),
        "reason": _BIDI_CTRL_RE.sub("", payload.reason),
        "block_reason": device_doc.get("block_reason", "Multi-account anti-abuse trigger"),
        "accounts_attempted": len(device_doc.get("known_emails") or []),
        "status": "pending_officer_review",
        "created_at": now,
        "updated_at": now,
    }
    await db["device_appeals"].insert_one(appeal_doc)

    return {
        "appeal_id": appeal_id,
        "device_tag": appeal_doc["device_tag"],
        "status": "pending_officer_review",
        "message": "Your Help Center appeal has been sent to the ODOP District Officer. Your device will remain locked until approved.",
    }


@router.get("/api/verifier/device-appeals")
async def list_device_appeals(
    officer: Dict[str, Any] = Depends(require_roles("verifier")),
) -> List[Dict[str, Any]]:
    """Lists Help Center blocked-device unblock appeals for District Officer review."""
    check_rate_limit(f"officer_appeals_list:{officer['_id']}", max_requests=40, window_seconds=60)
    db = get_db()
    cursor = db["device_appeals"].find({}).sort("created_at", DESCENDING).limit(50)
    docs = await cursor.to_list(length=50)
    return [
        {
            "appeal_id": d["appeal_id"],
            "device_tag": d.get("device_tag", "DEV-UNKNOWN"),
            "full_name": d.get("full_name", ""),
            "email": d.get("email", ""),
            "reason": d.get("reason", ""),
            "block_reason": d.get("block_reason", ""),
            "accounts_attempted": int(d.get("accounts_attempted", 0)),
            "status": d.get("status", "pending_officer_review"),
            "officer_notes": d.get("officer_notes"),
            "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else str(d.get("created_at", "")),
        }
        for d in docs
    ]


@router.post("/api/verifier/device-appeals/{appeal_id}/decide")
async def decide_device_appeal(
    payload: DeviceAppealDecisionRequest,
    appeal_id: str = Path(..., min_length=8, max_length=64, pattern=r"^apl_[a-f0-9]{12,24}$"),
    officer: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """District Officer approves (unblocks device) or rejects a Help Center device appeal."""
    check_rate_limit(f"officer_appeals_decide:{officer['_id']}", max_requests=30, window_seconds=60)
    db = get_db()
    now = datetime.now(timezone.utc)

    # Atomic conditional update prevents TOCTOU double-approval
    updated = await db["device_appeals"].find_one_and_update(
        {"appeal_id": appeal_id, "status": "pending_officer_review"},
        {
            "$set": {
                "status": payload.decision,
                "officer_user_id": str(officer["_id"]),
                "officer_name": officer.get("full_name", "District Officer"),
                "officer_district_id": officer.get("district_id"),
                "officer_notes": payload.officer_notes,
                "decided_at": now,
                "updated_at": now,
            }
        },
        return_document=ReturnDocument.AFTER,
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Appeal not found or already decided by an officer.",
        )

    if payload.decision == "approved":
        await db["device_registry"].update_one(
            {"device_hash": updated["device_hash"]},
            {
                "$set": {
                    "status": "active",
                    "blocked_ip_hash": None,
                    "violation_count": 0,
                    "known_emails": [],
                    "unblocked_by_officer_id": str(officer["_id"]),
                    "unblocked_at": now,
                    "updated_at": now,
                }
            },
        )

    return {
        "appeal_id": appeal_id,
        "device_tag": updated.get("device_tag"),
        "decision": payload.decision,
        "device_status": "active" if payload.decision == "approved" else "blocked",
        "message": (
            f"Device {updated.get('device_tag')} approved and UNBLOCKED by District Officer."
            if payload.decision == "approved"
            else f"Appeal rejected. Device {updated.get('device_tag')} remains BLOCKED."
        ),
    }
