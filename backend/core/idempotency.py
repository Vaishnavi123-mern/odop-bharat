import hashlib
import json
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional

from fastapi import HTTPException, status
from pymongo.errors import DuplicateKeyError

from db.mongo import get_db

_IDEMPOTENCY_TTL_HOURS = 24


def compute_request_hash(payload: Dict[str, Any]) -> str:
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


async def claim_idempotency(
    key: Optional[str],
    actor_user_id: str,
    payload: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    """Atomic claim-first idempotency guard (prevents concurrent double-submit TOCTOU races)."""
    if not key or not key.strip():
        return None

    clean_key = key.strip()[:128]
    req_hash = compute_request_hash(payload)
    now = datetime.now(timezone.utc)
    db = get_db()

    try:
        await db["idempotency_keys"].insert_one(
            {
                "key": clean_key,
                "actor_user_id": actor_user_id,
                "request_hash": req_hash,
                "state": "in_progress",
                "response_body": None,
                "created_at": now,
                "expires_at": now + timedelta(hours=_IDEMPOTENCY_TTL_HOURS),
            }
        )
        return None
    except DuplicateKeyError:
        existing = await db["idempotency_keys"].find_one(
            {"key": clean_key, "actor_user_id": actor_user_id}
        )
        if existing is None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Concurrent idempotent request conflict. Please retry.",
            )
        if existing.get("request_hash") != req_hash:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Idempotency-Key already used with a different request payload.",
            )
        if existing.get("state") == "in_progress":
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An identical request with this Idempotency-Key is already in progress.",
            )
        return existing.get("response_body")


async def complete_idempotency(
    key: Optional[str],
    actor_user_id: str,
    response_body: Dict[str, Any],
    status_code: int = 200,
) -> None:
    if not key or not key.strip():
        return
    clean_key = key.strip()[:128]
    db = get_db()
    await db["idempotency_keys"].update_one(
        {"key": clean_key, "actor_user_id": actor_user_id},
        {"$set": {"state": "completed", "status_code": status_code, "response_body": response_body}},
    )


async def release_idempotency(key: Optional[str], actor_user_id: str) -> None:
    if not key or not key.strip():
        return
    clean_key = key.strip()[:128]
    db = get_db()
    await db["idempotency_keys"].delete_one(
        {"key": clean_key, "actor_user_id": actor_user_id, "state": "in_progress"}
    )