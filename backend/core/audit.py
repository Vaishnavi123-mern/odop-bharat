import asyncio
import hashlib
import hmac
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from motor.motor_asyncio import AsyncIOMotorClientSession
from pymongo import ASCENDING

from config import get_settings
from core.crypto_passport import derive_subkey, sha256_hex
from db.mongo import get_db, get_next_sequence

GENESIS_HASH = "0" * 64
_AUDIT_DOMAIN = b"ODOP-BHARAT-AUDIT-V1"
_audit_append_lock = asyncio.Lock()


def _compute_event_hash(
    seq_no: int,
    prev_hash: str,
    event_type: str,
    entity_type: str,
    entity_id: str,
    actor_user_id: str,
    payload_hash: str,
    created_at_iso: str,
) -> str:
    material = (
        f"{seq_no}|{prev_hash}|{event_type}|{entity_type}|{entity_id}|"
        f"{actor_user_id}|{payload_hash}|{created_at_iso}"
    )
    return hashlib.sha256(material.encode("utf-8")).hexdigest()


def _compute_audit_hmac(key_id: str, event_hash: str) -> str:
    settings = get_settings()
    master_secret = settings.qr_keys[key_id]
    audit_key = derive_subkey(master_secret, f"odop-audit-hmac-v1:{key_id}".encode("utf-8"))
    msg = _AUDIT_DOMAIN + b"\n" + key_id.encode("utf-8") + b"\n" + event_hash.encode("ascii")
    return hmac.new(audit_key, msg, hashlib.sha256).hexdigest()


async def append_audit_event(
    event_type: str,
    entity_type: str,
    entity_id: str,
    actor_user_id: str,
    metadata: Dict[str, Any],
    session: Optional[AsyncIOMotorClientSession] = None,
) -> Dict[str, Any]:
    """
    Appends an immutable, hash-chained, HMAC-sealed audit event.
    Serialized via an async lock with fail-closed prev_hash linkage to prevent
    concurrent hash-chain forks or silent GENESIS_HASH corruption.
    """
    db = get_db()
    settings = get_settings()
    key_id = settings.QR_ACTIVE_KEY_ID

    async with _audit_append_lock:
        seq_no = await get_next_sequence("audit_events", session=session)
        if seq_no == 1:
            prev_hash = GENESIS_HASH
        else:
            prev_doc = None
            for _ in range(12):
                prev_doc = await db["audit_events"].find_one(
                    {"seq_no": seq_no - 1},
                    {"event_hash": 1},
                    session=session,
                )
                if prev_doc is not None:
                    break
                await asyncio.sleep(0.05)
            if prev_doc is None or not prev_doc.get("event_hash"):
                raise RuntimeError(
                    f"Audit chain integrity guard: predecessor seq_no={seq_no - 1} not found"
                )
            prev_hash = str(prev_doc["event_hash"])

        now = datetime.now(timezone.utc)
        created_at_iso = now.isoformat()
        payload_hash = sha256_hex(metadata)
        event_hash = _compute_event_hash(
            seq_no=seq_no,
            prev_hash=prev_hash,
            event_type=event_type,
            entity_type=entity_type,
            entity_id=entity_id,
            actor_user_id=actor_user_id,
            payload_hash=payload_hash,
            created_at_iso=created_at_iso,
        )
        hmac_seal = _compute_audit_hmac(key_id, event_hash)

        doc = {
            "seq_no": seq_no,
            "event_type": event_type,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "actor_user_id": actor_user_id,
            "metadata": metadata,
            "payload_hash": payload_hash,
            "prev_hash": prev_hash,
            "event_hash": event_hash,
            "key_id": key_id,
            "hmac_seal": hmac_seal,
            "created_at_iso": created_at_iso,
            "created_at": now,
        }
        await db["audit_events"].insert_one(doc, session=session)
        return {
            "seq_no": seq_no,
            "event_hash": event_hash,
            "prev_hash": prev_hash,
            "created_at": created_at_iso,
        }


async def verify_audit_chain(limit: int = 1000) -> Dict[str, Any]:
    """
    Walks audit_events in ascending seq_no order and mathematically verifies:
    1. Contiguous sequence numbering (no deleted/missing rows)
    2. Hash-chain prev_hash linkage from GENESIS
    3. Canonical payload_hash integrity
    4. Event SHA-256 digest integrity
    5. Server HMAC-SHA256 seal (blocks full-DB rewrite attacks)
    """
    db = get_db()
    settings = get_settings()
    safe_limit = max(1, min(limit, 5000))
    total_events = await db["audit_events"].count_documents({})
    cursor = db["audit_events"].find({}).sort("seq_no", ASCENDING).limit(safe_limit)
    events = await cursor.to_list(length=safe_limit)

    if not events:
        return {
            "status": "empty",
            "total_events": int(total_events),
            "checked_events": 0,
            "fully_verified": True,
            "latest_seq_no": 0,
            "latest_hash": GENESIS_HASH,
            "broken_at_seq": None,
            "reason": None,
        }

    expected_prev = GENESIS_HASH
    expected_seq = 1

    for ev in events:
        seq_no = ev.get("seq_no")
        if seq_no != expected_seq:
            return {
                "status": "tampered",
                "total_events": int(total_events),
                "checked_events": expected_seq - 1,
                "fully_verified": False,
                "latest_seq_no": expected_seq - 1,
                "latest_hash": expected_prev,
                "broken_at_seq": seq_no,
                "reason": f"Sequence gap detected: expected {expected_seq}, found {seq_no}",
            }

        if not hmac.compare_digest(str(ev.get("prev_hash", "")), expected_prev):
            return {
                "status": "tampered",
                "total_events": int(total_events),
                "checked_events": seq_no - 1,
                "fully_verified": False,
                "latest_seq_no": seq_no - 1,
                "latest_hash": expected_prev,
                "broken_at_seq": seq_no,
                "reason": "prev_hash linkage mismatch",
            }

        recomputed_payload_hash = sha256_hex(ev.get("metadata") or {})
        if not hmac.compare_digest(recomputed_payload_hash, str(ev.get("payload_hash", ""))):
            return {
                "status": "tampered",
                "total_events": int(total_events),
                "checked_events": seq_no - 1,
                "fully_verified": False,
                "latest_seq_no": seq_no - 1,
                "latest_hash": expected_prev,
                "broken_at_seq": seq_no,
                "reason": "Event metadata payload_hash mismatch",
            }

        recomputed_event_hash = _compute_event_hash(
            seq_no=seq_no,
            prev_hash=expected_prev,
            event_type=str(ev.get("event_type", "")),
            entity_type=str(ev.get("entity_type", "")),
            entity_id=str(ev.get("entity_id", "")),
            actor_user_id=str(ev.get("actor_user_id", "")),
            payload_hash=recomputed_payload_hash,
            created_at_iso=str(ev.get("created_at_iso", "")),
        )
        if not hmac.compare_digest(recomputed_event_hash, str(ev.get("event_hash", ""))):
            return {
                "status": "tampered",
                "total_events": int(total_events),
                "checked_events": seq_no - 1,
                "fully_verified": False,
                "latest_seq_no": seq_no - 1,
                "latest_hash": expected_prev,
                "broken_at_seq": seq_no,
                "reason": "event_hash digest mismatch",
            }

        key_id = str(ev.get("key_id", ""))
        if key_id not in settings.qr_keys:
            return {
                "status": "tampered",
                "total_events": int(total_events),
                "checked_events": seq_no - 1,
                "fully_verified": False,
                "latest_seq_no": seq_no - 1,
                "latest_hash": expected_prev,
                "broken_at_seq": seq_no,
                "reason": f"Unknown audit signing key_id '{key_id}'",
            }

        expected_hmac = _compute_audit_hmac(key_id, recomputed_event_hash)
        if not hmac.compare_digest(expected_hmac, str(ev.get("hmac_seal", ""))):
            return {
                "status": "tampered",
                "total_events": int(total_events),
                "checked_events": seq_no - 1,
                "fully_verified": False,
                "latest_seq_no": seq_no - 1,
                "latest_hash": expected_prev,
                "broken_at_seq": seq_no,
                "reason": "HMAC seal verification failed",
            }

        expected_prev = recomputed_event_hash
        expected_seq += 1

    return {
        "status": "intact",
        "total_events": int(total_events),
        "checked_events": len(events),
        "fully_verified": len(events) == int(total_events),
        "latest_seq_no": expected_seq - 1,
        "latest_hash": expected_prev,
        "broken_at_seq": None,
        "reason": None,
    }


async def create_audit_checkpoint(actor_user_id: str) -> Dict[str, Any]:
    """Verifies chain integrity and writes an idempotent signed checkpoint to audit_checkpoints."""
    report = await verify_audit_chain()
    if report["status"] != "intact" or report["latest_seq_no"] == 0:
        return {"checkpoint_created": False, "verification": report}

    db = get_db()
    settings = get_settings()
    key_id = settings.QR_ACTIVE_KEY_ID
    seq_no = int(report["latest_seq_no"])
    head_hash = str(report["latest_hash"])
    checkpoint_hmac = _compute_audit_hmac(key_id, f"CHECKPOINT:{seq_no}:{head_hash}")
    now = datetime.now(timezone.utc)

    await db["audit_checkpoints"].update_one(
        {"up_to_seq_no": seq_no},
        {
            "$setOnInsert": {
                "up_to_seq_no": seq_no,
                "chain_head_hash": head_hash,
                "key_id": key_id,
                "checkpoint_hmac": checkpoint_hmac,
                "created_by": actor_user_id,
                "created_at": now,
            }
        },
        upsert=True,
    )
    return {
        "checkpoint_created": True,
        "up_to_seq_no": seq_no,
        "chain_head_hash": head_hash,
        "checkpoint_hmac": checkpoint_hmac,
        "verification": report,
    }