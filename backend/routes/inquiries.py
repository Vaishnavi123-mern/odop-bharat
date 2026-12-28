"""Encrypted 13-Language Global <-> Local Buyer-Artisan Chat Routes (Inquiries — DoS & Spam Hardened).

Security & Privacy Guarantees:
- Strict 2-Participant Isolation: ONLY the thread's buyer and artisan can read or post (officers/others get 403).
- Envelope AES-256-GCM encryption at rest in MongoDB bound to canonical JSON AAD (`inquiry_id`, `sender_user_id`).
- Zero plaintext chat messages stored in MongoDB.
- Anti-DoS Cap (`MAX_MESSAGES_PER_THREAD = 500`) prevents MongoDB 16MB BSON document exhaustion attacks.
- Anti-Spam Deduplication: reuses an existing open thread for the same `(buyer_user_id, product_id)`.
- Auto-translation into receiver's chosen language (offline-first; Option B PII-redacted Gemini only for complex sentences).
- Returns 100% offline `voice_profile` for sweet female browser voice playback.
"""

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends, HTTPException, Path, status
from pymongo import DESCENDING

from core.aadhaar_vault import decrypt_chat_message, encrypt_chat_message
from core.security import check_rate_limit, require_roles
from db.mongo import get_db
from schemas.step4 import (
    InquiryCreateRequest,
    InquiryMessageRequest,
    LanguagePreferenceUpdateRequest,
)
from services.ai_catalog import get_voice_profile, translate_chat_message

router = APIRouter(prefix="/api/inquiries", tags=["Encrypted Multilingual Chat"])

MAX_MESSAGES_PER_THREAD = 500


def _assert_participant(inquiry_doc: Dict[str, Any], user_id: str) -> str:
    """Enforces strict 2-participant access control and returns caller's role in the thread."""
    if str(inquiry_doc.get("buyer_user_id")) == user_id:
        return "buyer"
    if str(inquiry_doc.get("artisan_user_id")) == user_id:
        return "artisan"
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied: you are not a participant in this conversation.",
    )


def _decrypt_thread_messages(inquiry_doc: Dict[str, Any], viewer_role: str) -> List[Dict[str, Any]]:
    inquiry_id = str(inquiry_doc["_id"])
    decrypted: List[Dict[str, Any]] = []
    for msg in inquiry_doc.get("messages") or []:
        sender_id = str(msg["sender_user_id"])
        try:
            plain = decrypt_chat_message(
                vault_blob=msg["vault_blob"],
                inquiry_id=inquiry_id,
                sender_user_id=sender_id,
            )
        except Exception:
            plain = {"original_text": "[encrypted-unavailable]", "translated_text": "[encrypted-unavailable]"}

        sent_at = msg.get("sent_at")
        display_text = (
            plain["original_text"]
            if msg.get("sender_role") == viewer_role
            else plain["translated_text"]
        )
        decrypted.append(
            {
                "message_id": msg["message_id"],
                "sender_role": msg["sender_role"],
                "source_lang": msg["source_lang"],
                "target_lang": msg["target_lang"],
                "display_text": display_text,
                "original_text": plain["original_text"],
                "translated_text": plain["translated_text"],
                "engine_used": msg.get("engine_used", "offline_local_translator_v3"),
                "voice_profile": get_voice_profile(
                    msg["source_lang"] if msg.get("sender_role") == viewer_role else msg["target_lang"]
                ),
                "sent_at": sent_at.isoformat() if isinstance(sent_at, datetime) else str(sent_at or ""),
            }
        )
    return decrypted


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_inquiry(
    payload: InquiryCreateRequest,
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Starts (or appends to an existing open) encrypted auto-translated chat thread between Buyer & Artisan."""
    buyer_user_id = str(user["_id"])
    check_rate_limit(
        f"inquiry_create:{buyer_user_id}",
        max_requests=15,
        window_seconds=60,
        detail="Too many inquiry creations. Please wait a minute.",
    )

    db = get_db()
    product = await db["products"].find_one({"_id": payload.product_id, "status": "active"})
    if product is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active product not found.")

    artisan = await db["artisans"].find_one({"_id": product["artisan_id"]})
    if artisan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artisan shop not found.")

    artisan_user_id = str(artisan["user_id"])
    if artisan_user_id == buyer_user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot start a buyer inquiry with your own artisan shop.",
        )

    now = datetime.now(timezone.utc)
    # Anti-spam: reuse existing open thread for the same buyer + product
    existing = await db["inquiries"].find_one(
        {"buyer_user_id": buyer_user_id, "product_id": str(product["_id"]), "status": "open"}
    )
    if existing is not None:
        if len(existing.get("messages") or []) >= MAX_MESSAGES_PER_THREAD:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"This conversation has reached the maximum limit of {MAX_MESSAGES_PER_THREAD} messages.",
            )
        inquiry_id = str(existing["_id"])
        buyer_lang = payload.buyer_language
        artisan_lang = str(existing.get("artisan_language", "hi"))
        tr = await translate_chat_message(
            text=payload.initial_message,
            source_lang=buyer_lang,
            target_lang=artisan_lang,
            mode=payload.translation_mode,
        )
        encrypted_blob = encrypt_chat_message(
            original_text=payload.initial_message,
            translated_text=tr["translated_text"],
            inquiry_id=inquiry_id,
            sender_user_id=buyer_user_id,
        )
        msg_record = {
            "message_id": f"msg_{uuid.uuid4().hex[:12]}",
            "sender_user_id": buyer_user_id,
            "sender_role": "buyer",
            "source_lang": buyer_lang,
            "target_lang": artisan_lang,
            "engine_used": tr["engine_used"],
            "vault_blob": encrypted_blob,
            "sent_at": now,
        }
        await db["inquiries"].update_one(
            {"_id": inquiry_id},
            {
                "$push": {"messages": msg_record},
                "$set": {"buyer_language": buyer_lang, "updated_at": now},
            },
        )
        existing["messages"] = list(existing.get("messages") or []) + [msg_record]
        return {
            "inquiry_id": inquiry_id,
            "reused_existing_thread": True,
            "product_id": existing["product_id"],
            "product_title": existing.get("product_title"),
            "artisan_name": existing.get("artisan_name"),
            "buyer_language": buyer_lang,
            "artisan_language": artisan_lang,
            "encrypted_at_rest": True,
            "voice_profile": get_voice_profile(buyer_lang),
            "messages": _decrypt_thread_messages(existing, viewer_role="buyer"),
        }

    inquiry_id = f"inq_{uuid.uuid4().hex[:14]}"
    artisan_lang = "hi"
    buyer_lang = payload.buyer_language

    tr = await translate_chat_message(
        text=payload.initial_message,
        source_lang=buyer_lang,
        target_lang=artisan_lang,
        mode=payload.translation_mode,
    )

    encrypted_blob = encrypt_chat_message(
        original_text=payload.initial_message,
        translated_text=tr["translated_text"],
        inquiry_id=inquiry_id,
        sender_user_id=buyer_user_id,
    )

    msg_id = f"msg_{uuid.uuid4().hex[:12]}"
    inquiry_doc = {
        "_id": inquiry_id,
        "product_id": str(product["_id"]),
        "product_title": str(product.get("title_en", "ODOP Product")),
        "district_id": str(product.get("district_id", "")),
        "buyer_user_id": buyer_user_id,
        "buyer_name": str(user.get("full_name", "Buyer")),
        "artisan_id": str(artisan["_id"]),
        "artisan_user_id": artisan_user_id,
        "artisan_name": str(artisan.get("display_name", "UP Artisan")),
        "buyer_language": buyer_lang,
        "artisan_language": artisan_lang,
        "status": "open",
        "messages": [
            {
                "message_id": msg_id,
                "sender_user_id": buyer_user_id,
                "sender_role": "buyer",
                "source_lang": buyer_lang,
                "target_lang": artisan_lang,
                "engine_used": tr["engine_used"],
                "vault_blob": encrypted_blob,
                "sent_at": now,
            }
        ],
        "created_at": now,
        "updated_at": now,
    }
    await db["inquiries"].insert_one(inquiry_doc)

    return {
        "inquiry_id": inquiry_id,
        "reused_existing_thread": False,
        "product_id": inquiry_doc["product_id"],
        "product_title": inquiry_doc["product_title"],
        "artisan_name": inquiry_doc["artisan_name"],
        "buyer_language": buyer_lang,
        "artisan_language": artisan_lang,
        "encrypted_at_rest": True,
        "voice_profile": get_voice_profile(buyer_lang),
        "messages": _decrypt_thread_messages(inquiry_doc, viewer_role="buyer"),
    }


@router.get("/mine")
async def list_my_inquiries(
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> List[Dict[str, Any]]:
    """Lists threads belonging strictly to the authenticated buyer or artisan (officers cannot access)."""
    db = get_db()
    user_id = str(user["_id"])
    role = str(user.get("role"))

    query = {"buyer_user_id": user_id} if role == "buyer" else {"artisan_user_id": user_id}
    cursor = (
        db["inquiries"]
        .find(
            query,
            {
                "product_id": 1,
                "product_title": 1,
                "district_id": 1,
                "buyer_name": 1,
                "artisan_name": 1,
                "buyer_language": 1,
                "artisan_language": 1,
                "status": 1,
                "updated_at": 1,
                "messages": {"$slice": -1},
            },
        )
        .sort("updated_at", DESCENDING)
        .limit(50)
    )
    docs = await cursor.to_list(length=50)
    results: List[Dict[str, Any]] = []
    for d in docs:
        updated = d.get("updated_at")
        my_lang = d.get("buyer_language", "en") if role == "buyer" else d.get("artisan_language", "hi")
        results.append(
            {
                "inquiry_id": str(d["_id"]),
                "product_id": d.get("product_id"),
                "product_title": d.get("product_title"),
                "district_id": d.get("district_id"),
                "counterparty_name": d.get("artisan_name") if role == "buyer" else d.get("buyer_name"),
                "my_language": my_lang,
                "status": d.get("status", "open"),
                "encrypted_at_rest": True,
                "updated_at": updated.isoformat() if isinstance(updated, datetime) else str(updated or ""),
            }
        )
    return results


@router.get("/{inquiry_id}")
async def get_inquiry_thread(
    inquiry_id: str = Path(..., min_length=6, max_length=64, pattern=r"^inq_[A-Za-z0-9]+$"),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    """Reads and decrypts a chat thread strictly for its 2 participants."""
    check_rate_limit(f"inquiry_read:{user['_id']}", max_requests=60, window_seconds=60)
    db = get_db()
    doc = await db["inquiries"].find_one({"_id": inquiry_id})
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    viewer_role = _assert_participant(doc, str(user["_id"]))
    my_lang = doc.get("buyer_language", "en") if viewer_role == "buyer" else doc.get("artisan_language", "hi")
    return {
        "inquiry_id": inquiry_id,
        "product_id": doc["product_id"],
        "product_title": doc.get("product_title"),
        "buyer_name": doc.get("buyer_name"),
        "artisan_name": doc.get("artisan_name"),
        "buyer_language": doc.get("buyer_language", "en"),
        "artisan_language": doc.get("artisan_language", "hi"),
        "my_role": viewer_role,
        "my_language": my_lang,
        "voice_profile": get_voice_profile(my_lang),
        "encrypted_at_rest": True,
        "messages": _decrypt_thread_messages(doc, viewer_role=viewer_role),
    }


@router.post("/{inquiry_id}/messages", status_code=status.HTTP_201_CREATED)
async def send_inquiry_message(
    payload: InquiryMessageRequest,
    inquiry_id: str = Path(..., min_length=6, max_length=64, pattern=r"^inq_[A-Za-z0-9]+$"),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    """Sends an auto-translated, Envelope AES-256-GCM encrypted message with 500-message anti-DoS cap."""
    sender_user_id = str(user["_id"])
    check_rate_limit(
        f"inquiry_msg:{sender_user_id}",
        max_requests=30,
        window_seconds=60,
        detail="Too many messages sent. Please slow down.",
    )

    db = get_db()
    doc = await db["inquiries"].find_one({"_id": inquiry_id})
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    sender_role = _assert_participant(doc, sender_user_id)
    if len(doc.get("messages") or []) >= MAX_MESSAGES_PER_THREAD:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This conversation has reached the maximum limit of {MAX_MESSAGES_PER_THREAD} messages.",
        )

    if sender_role == "buyer":
        src_lang = doc.get("buyer_language", "en")
        tgt_lang = doc.get("artisan_language", "hi")
    else:
        src_lang = doc.get("artisan_language", "hi")
        tgt_lang = doc.get("buyer_language", "en")

    tr = await translate_chat_message(
        text=payload.text,
        source_lang=src_lang,
        target_lang=tgt_lang,
        mode=payload.translation_mode,
    )
    encrypted_blob = encrypt_chat_message(
        original_text=payload.text,
        translated_text=tr["translated_text"],
        inquiry_id=inquiry_id,
        sender_user_id=sender_user_id,
    )

    now = datetime.now(timezone.utc)
    msg_id = f"msg_{uuid.uuid4().hex[:12]}"
    msg_record = {
        "message_id": msg_id,
        "sender_user_id": sender_user_id,
        "sender_role": sender_role,
        "source_lang": src_lang,
        "target_lang": tgt_lang,
        "engine_used": tr["engine_used"],
        "vault_blob": encrypted_blob,
        "sent_at": now,
    }

    # Atomic guard prevents race condition exceeding MAX_MESSAGES_PER_THREAD
    res = await db["inquiries"].update_one(
        {"_id": inquiry_id, f"messages.{MAX_MESSAGES_PER_THREAD - 1}": {"$exists": False}},
        {"$push": {"messages": msg_record}, "$set": {"updated_at": now}},
    )
    if res.modified_count == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"This conversation has reached the maximum limit of {MAX_MESSAGES_PER_THREAD} messages.",
        )

    return {
        "inquiry_id": inquiry_id,
        "message_id": msg_id,
        "sender_role": sender_role,
        "source_lang": src_lang,
        "target_lang": tgt_lang,
        "original_text": payload.text,
        "translated_text": tr["translated_text"],
        "engine_used": tr["engine_used"],
        "privacy_mode": tr["privacy_mode"],
        "pii_redacted_count": tr.get("pii_redacted_count", 0),
        "receiver_voice_profile": tr["voice_profile"],
        "encrypted_at_rest": True,
        "sent_at": now.isoformat(),
    }


@router.patch("/{inquiry_id}/language")
async def update_my_chat_language(
    payload: LanguagePreferenceUpdateRequest,
    inquiry_id: str = Path(..., min_length=6, max_length=64, pattern=r"^inq_[A-Za-z0-9]+$"),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    """Updates the caller's preferred incoming language for future auto-translated messages."""
    check_rate_limit(f"inquiry_lang:{user['_id']}", max_requests=20, window_seconds=60)
    db = get_db()
    doc = await db["inquiries"].find_one({"_id": inquiry_id})
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    role = _assert_participant(doc, str(user["_id"]))
    field_name = "buyer_language" if role == "buyer" else "artisan_language"
    now = datetime.now(timezone.utc)
    await db["inquiries"].update_one(
        {"_id": inquiry_id},
        {"$set": {field_name: payload.preferred_language, "updated_at": now}},
    )
    return {
        "inquiry_id": inquiry_id,
        "role": role,
        "preferred_language": payload.preferred_language,
        "voice_profile": get_voice_profile(payload.preferred_language),
    }
