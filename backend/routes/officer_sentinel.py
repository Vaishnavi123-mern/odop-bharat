"""
Phase 5: UP District DIC Officer AI Governance, Universal Case Lookup,
Multi-Officer Load Balancing & 24/7 Security Sentinel (SOAR).

Security & Zero-Regression Guarantees:
1. Self-Lockout Guard: Officer can NEVER lock/block their own user_id, any verifier account,
   or their active device_hash during containment.
2. Atlas M0 Flood Defense: security_incidents uses a 5-minute dedup bucket + atomic $inc hit_count
   and a 30-day TTL expires_at field.
3. ReDoS & Cross-District IDOR Defense: /api/officer/lookup enforces max 80 chars, re.escape(),
   and strict user.district_id isolation on every collection queried.
4. Backwards-Compatible token_version: defaults to 0 so existing sessions remain valid until
   explicitly contained.
"""

from datetime import datetime, timedelta, timezone
import re
from typing import Any, Dict, List, Literal, Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Path, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pymongo import DESCENDING

from config import get_settings
from core.audit import append_audit_event
from core.device_guard import extract_device_hash, extract_ip_hash
from core.security import check_rate_limit, require_roles
from db.mongo import get_db

router = APIRouter(tags=["officer-sentinel-phase5"])

_INCIDENT_ID_RE = r"^inc_[a-f0-9]{10,24}$"
_MAX_LOOKUP_LEN = 80
_TTL_DAYS = 30
_DEDUP_WINDOW_SECONDS = 300


def _set_no_cache_headers(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    response.headers["Pragma"] = "no-cache"


def _require_officer_district(user: Dict[str, Any]) -> str:
    district_id = str(user.get("district_id") or "").strip().upper()
    if not district_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Officer account is missing an assigned UP district jurisdiction.",
        )
    return district_id


# ==================== SHARED HELPERS (USED BY AUTH & ESCROW ROUTES) ====================


async def record_security_incident(
    *,
    district_id: str,
    attack_type: str,
    severity: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"],
    summary: str,
    source_ip_hash: str = "unknown",
    device_hash: Optional[str] = None,
    target_user_id: Optional[str] = None,
    target_email: Optional[str] = None,
    ai_recommendation: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> Optional[str]:
    """
    Atlas M0 flood-safe security incident logger.
    Deduplicates on (district_id, source_ip_hash, attack_type) inside a 5-minute bucket
    using atomic upsert + $inc: {hit_count: 1}, with a 30-day TTL expires_at.
    Never raises to callers so auth/commerce flows never break.
    """
    try:
        db = get_db()
        now = datetime.now(timezone.utc)
        norm_district = str(district_id or "UP-KNP").strip().upper() or "UP-KNP"
        bucket_5m = int(now.timestamp()) // _DEDUP_WINDOW_SECONDS
        ip_key = str(source_ip_hash or "unknown")[:32]
        atk_key = re.sub(r"[^a-zA-Z0-9_-]", "_", str(attack_type or "suspicious_activity"))[:48]
        dedup_key = f"{norm_district}:{ip_key}:{atk_key}:{bucket_5m}"

        rec_text = ai_recommendation or (
            "Recommend 1-click 4-Lock Containment: invalidate active JWTs, block attacker device, "
            "freeze artisan bank payout, and seal event in SHA-256 audit ledger."
        )
        new_id = f"inc_{uuid.uuid4().hex[:14]}"
        device_tag = f"DEV-{str(device_hash)[:10].upper()}" if device_hash else "DEV-UNKNOWN"

        await db["security_incidents"].update_one(
            {"dedup_key": dedup_key},
            {
                "$inc": {"hit_count": 1},
                "$set": {
                    "last_seen_at": now,
                    "expires_at": now + timedelta(days=_TTL_DAYS),
                    "summary": str(summary)[:320],
                    "severity": severity,
                },
                "$setOnInsert": {
                    "_id": new_id,
                    "incident_id": new_id,
                    "dedup_key": dedup_key,
                    "district_id": norm_district,
                    "attack_type": atk_key,
                    "source_ip_hash": ip_key,
                    "device_hash": str(device_hash)[:64] if device_hash else None,
                    "device_tag": device_tag,
                    "target_user_id": str(target_user_id) if target_user_id else None,
                    "target_email": str(target_email)[:120] if target_email else None,
                    "ai_recommendation": rec_text[:320],
                    "status": "open",
                    "containment_actions": [],
                    "metadata": metadata or {},
                    "created_at": now,
                },
            },
            upsert=True,
        )
        doc = await db["security_incidents"].find_one({"dedup_key": dedup_key}, {"_id": 1})
        return str(doc["_id"]) if doc else new_id
    except Exception:
        return None


async def pick_least_loaded_officer(db, district_id: str) -> Dict[str, Optional[str]]:
    """
    Least-Loaded Round-Robin dispatcher across active district officers.
    Prefers officers with availability_status != 'on_leave'; falls back to any active officer in district.
    """
    norm_district = str(district_id or "").strip().upper()
    if not norm_district:
        return {"officer_id": None, "officer_name": None}

    officers = await db["users"].find(
        {"role": "verifier", "district_id": norm_district, "is_active": {"$ne": False}},
        {"_id": 1, "full_name": 1, "availability_status": 1},
    ).to_list(length=50)
    if not officers:
        return {"officer_id": None, "officer_name": None}

    available = [o for o in officers if str(o.get("availability_status") or "available") != "on_leave"]
    pool = available if available else officers

    best_officer = pool[0]
    best_load: Optional[int] = None
    for off in pool:
        oid = str(off["_id"])
        open_tickets = await db["support_tickets"].count_documents(
            {"district_id": norm_district, "assigned_officer_id": oid, "status": "open"}
        )
        if best_load is None or open_tickets < best_load:
            best_load = open_tickets
            best_officer = off

    return {
        "officer_id": str(best_officer["_id"]),
        "officer_name": str(best_officer.get("full_name") or f"{norm_district} District Officer"),
    }


def _diagnose_order_payout(order: Dict[str, Any], payout_profile: Optional[Dict[str, Any]]) -> Dict[str, str]:
    """Produces an Amazon/Flipkart-style plain-language payout & order diagnostic."""
    escrow = str(order.get("escrow_status") or "held_in_escrow")
    o_status = str(order.get("status") or order.get("order_status") or "placed")
    p_mode = str(order.get("payment_mode") or "")
    p_status = str(order.get("payment_status") or "")

    if escrow == "settled":
        utr = str(order.get("pfms_utr") or "Settled")
        return {
            "stage": "SETTLED",
            "reason": f"100% 0%-Commission DBT already settled to artisan bank (PFMS UTR: {utr}).",
        }
    if escrow == "refunded":
        ref = str(order.get("refund_ref") or "Refunded")
        return {
            "stage": "REFUNDED",
            "reason": f"Order permanently locked as REFUNDED to buyer (Ref: {ref}).",
        }
    if escrow == "disputed" or o_status in ("return_requested", "cancel_requested"):
        return {
            "stage": "DISPUTE_FROZEN",
            "reason": "Funds frozen in Govt Escrow due to active buyer return/cancel dispute. Resolve in Disputes tab.",
        }
    if p_mode == "cod" and p_status == "pending_on_delivery":
        return {
            "stage": "COD_PENDING",
            "reason": "COD cash not yet collected. Payout unlocks once seller marks order Delivered (cod_collected).",
        }
    if o_status not in ("delivered",):
        return {
            "stage": "IN_TRANSIT",
            "reason": f"Order is currently '{o_status}'. Escrow stays safely held until delivery is confirmed.",
        }
    if not payout_profile:
        return {
            "stage": "BANK_NOT_LINKED",
            "reason": "Order delivered, but artisan has not linked a Bank Account / UPI payout profile yet.",
        }
    if payout_profile.get("payout_frozen"):
        return {
            "stage": "SECURITY_FROZEN",
            "reason": "Artisan payout profile is FROZEN by Security Sentinel containment. Re-verify Bank KYC to unlock.",
        }
    if not payout_profile.get("dbt_verified"):
        return {
            "stage": "BANK_KYC_PENDING",
            "reason": "Artisan bank details are linked but awaiting Maker-Checker Officer 'Approve Bank KYC'.",
        }
    return {
        "stage": "READY_FOR_DBT",
        "reason": "All checks passed (Delivered + Bank KYC Verified). Ready for 1-click Officer 'Release DBT Payout'.",
    }


# ==================== REQUEST SCHEMAS ====================


class AiTriageRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question: str = Field(..., min_length=3, max_length=500)
    order_id: Optional[str] = Field(default=None, max_length=64)

    @field_validator("question")
    @classmethod
    def clean_q(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 3:
            raise ValueError("Please enter at least 3 characters.")
        return cleaned


class AvailabilityUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    availability_status: Optional[Literal["available", "on_leave"]] = None
    auto_shield_enabled: Optional[bool] = None


class ContainIncidentRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    officer_remarks: str = Field(
        default="Confirmed threat via AI Security Sentinel; 4-lock containment executed.",
        min_length=4,
        max_length=280,
    )


# ==================== 1. UNIVERSAL 1-SECOND X-RAY LOOKUP ====================


@router.get("/api/officer/lookup")
async def officer_universal_lookup(
    response: Response,
    q: str = Query(..., min_length=2, max_length=_MAX_LOOKUP_LEN),
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """
    Amazon/Flipkart-style district-scoped X-ray lookup by Order ID, Ticket ID,
    Email, Phone, Artisan Name, or User ID. Strictly locked to officer's district_id.
    """
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"officer_lookup:{uid}", max_requests=45, window_seconds=60)

    cleaned = " ".join(q.strip().split())[:_MAX_LOOKUP_LEN]
    if len(cleaned) < 2:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Query must be at least 2 characters.")

    escaped = re.escape(cleaned)
    regex_ci = {"$regex": escaped, "$options": "i"}
    db = get_db()

    # 1. District-scoped orders
    orders_raw = await db["orders"].find(
        {
            "district_id": district_id,
            "$or": [
                {"_id": regex_ci},
                {"order_id": regex_ci},
                {"buyer_name": regex_ci},
                {"buyer_email": regex_ci},
                {"buyer_phone": regex_ci},
                {"artisan_name": regex_ci},
                {"product_title": regex_ci},
                {"pfms_utr": regex_ci},
            ],
        }
    ).sort("created_at", DESCENDING).limit(10).to_list(length=10)

    artisan_ids = list({str(o.get("artisan_id") or "") for o in orders_raw if o.get("artisan_id")})
    payout_map: Dict[str, Dict[str, Any]] = {}
    if artisan_ids:
        profiles = await db["seller_payout_profiles"].find({"artisan_id": {"$in": artisan_ids}}).to_list(length=20)
        for p in profiles:
            payout_map[str(p.get("artisan_id"))] = p

    matched_orders = []
    for o in orders_raw:
        aid = str(o.get("artisan_id") or "")
        prof = payout_map.get(aid)
        diag = _diagnose_order_payout(o, prof)
        matched_orders.append(
            {
                "order_id": str(o.get("order_id") or o["_id"]),
                "product_title": str(o.get("product_title") or "ODOP Craft"),
                "buyer_name": str(o.get("buyer_name") or "Customer"),
                "artisan_id": aid,
                "artisan_name": str(o.get("artisan_name") or "UP Artisan"),
                "order_status": str(o.get("status") or o.get("order_status") or "placed"),
                "payment_mode": str(o.get("payment_mode") or ""),
                "payment_status": str(o.get("payment_status") or ""),
                "escrow_status": str(o.get("escrow_status") or "held_in_escrow"),
                "grand_total_inr": float(o.get("grand_total_inr") or 0),
                "artisan_payout_inr": float(o.get("artisan_payout_inr") or 0),
                "pfms_utr": o.get("pfms_utr"),
                "account_masked": prof.get("account_masked") if prof else None,
                "ifsc_code": prof.get("ifsc_code") if prof else None,
                "bank_kyc_verified": bool(prof and prof.get("dbt_verified")),
                "payout_frozen": bool(prof and prof.get("payout_frozen")),
                "diagnostic_stage": diag["stage"],
                "diagnostic_reason": diag["reason"],
            }
        )

    # 2. District-scoped artisans
    artisans_raw = await db["artisans"].find(
        {
            "district_id": district_id,
            "$or": [
                {"_id": regex_ci},
                {"user_id": regex_ci},
                {"display_name": regex_ci},
                {"craft_type": regex_ci},
            ],
        }
    ).limit(8).to_list(length=8)

    matched_artisans = []
    for a in artisans_raw:
        aid = str(a["_id"])
        prof = payout_map.get(aid) or await db["seller_payout_profiles"].find_one({"artisan_id": aid})
        matched_artisans.append(
            {
                "artisan_id": aid,
                "user_id": str(a.get("user_id") or ""),
                "display_name": str(a.get("display_name") or "UP Artisan"),
                "district_id": district_id,
                "craft_type": str(a.get("craft_type") or ""),
                "kyc_verified": bool(a.get("is_verified_artisan")),
                "bank_linked": bool(prof),
                "bank_kyc_verified": bool(prof and prof.get("dbt_verified")),
                "payout_frozen": bool(prof and prof.get("payout_frozen")),
                "account_masked": prof.get("account_masked") if prof else None,
                "ifsc_code": prof.get("ifsc_code") if prof else None,
            }
        )

    # 3. District-scoped support tickets
    tickets_raw = await db["support_tickets"].find(
        {
            "district_id": district_id,
            "$or": [
                {"_id": regex_ci},
                {"subject": regex_ci},
                {"artisan_name": regex_ci},
                {"requester_name": regex_ci},
                {"requester_user_id": regex_ci},
            ],
        }
    ).sort("created_at", DESCENDING).limit(8).to_list(length=8)

    matched_tickets = [
        {
            "ticket_id": str(t["_id"]),
            "requester_role": str(t.get("requester_role") or "artisan"),
            "requester_name": str(t.get("requester_name") or t.get("artisan_name") or "User"),
            "category": str(t.get("category") or "general"),
            "subject": str(t.get("subject") or ""),
            "status": str(t.get("status") or "open"),
            "assigned_officer_name": t.get("assigned_officer_name"),
        }
        for t in tickets_raw
    ]

    # 4. District-scoped security incidents
    incidents_raw = await db["security_incidents"].find(
        {
            "district_id": district_id,
            "$or": [
                {"_id": regex_ci},
                {"target_email": regex_ci},
                {"target_user_id": regex_ci},
                {"device_tag": regex_ci},
                {"attack_type": regex_ci},
            ],
        }
    ).sort("last_seen_at", DESCENDING).limit(5).to_list(length=5)

    matched_incidents = [
        {
            "incident_id": str(i["_id"]),
            "attack_type": str(i.get("attack_type") or ""),
            "severity": str(i.get("severity") or "MEDIUM"),
            "status": str(i.get("status") or "open"),
            "hit_count": int(i.get("hit_count") or 1),
            "summary": str(i.get("summary") or ""),
        }
        for i in incidents_raw
    ]

    return {
        "query": cleaned,
        "district_id": district_id,
        "total_matches": len(matched_orders) + len(matched_artisans) + len(matched_tickets) + len(matched_incidents),
        "orders": matched_orders,
        "artisans": matched_artisans,
        "tickets": matched_tickets,
        "incidents": matched_incidents,
    }


# ==================== 2. AI TIER-1 SUPPORT CONCIERGE (AUTO-TRIAGE) ====================


@router.post("/api/support/ai-triage")
async def support_ai_triage(
    payload: AiTriageRequest,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    """
    Instant Tier-1 AI Support Concierge: answers routine order/payout/GST/QR queries
    directly from live MongoDB state so District Officers only receive escalated cases.
    """
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    role = str(user.get("role"))
    check_rate_limit(f"ai_triage:{uid}", max_requests=25, window_seconds=60)
    db = get_db()

    q_lower = payload.question.lower()
    escalation_keywords = ("fraud", "hack", "scam", "refund", "return", "damaged", "fake", "counterfeit", "block", "unblock", "dispute", "officer")
    needs_escalation = any(k in q_lower for k in escalation_keywords)

    # Fetch user's latest relevant order
    order_doc = None
    if payload.order_id:
        oid_clean = payload.order_id.strip()
        flt: Dict[str, Any] = {"$or": [{"_id": oid_clean}, {"order_id": oid_clean}]}
        if role == "buyer":
            flt["buyer_user_id"] = uid
            order_doc = await db["orders"].find_one(flt)
        else:
            artisan = await db["artisans"].find_one({"user_id": uid}, {"_id": 1})
            if artisan:
                flt["artisan_id"] = str(artisan["_id"])
                order_doc = await db["orders"].find_one(flt)
            else:
                order_doc = None
    else:
        if role == "buyer":
            order_doc = await db["orders"].find_one({"buyer_user_id": uid}, sort=[("created_at", DESCENDING)])
        else:
            artisan = await db["artisans"].find_one({"user_id": uid}, {"_id": 1})
            if artisan:
                order_doc = await db["orders"].find_one({"artisan_id": str(artisan["_id"])}, sort=[("created_at", DESCENDING)])

    facts: List[str] = []
    answer_parts: List[str] = []

    if order_doc:
        oid_display = str(order_doc.get("order_id") or order_doc["_id"])
        if role == "buyer":
            # Privacy isolation: buyers only see their own order/delivery/refund status (never artisan bank/KYC/PFMS UTR)
            o_st = str(order_doc.get("status") or order_doc.get("order_status") or "placed")
            p_st = str(order_doc.get("payment_status") or "pending")
            facts.append(f"Order {oid_display}: {o_st} | Payment: {p_st}")
            if any(k in q_lower for k in ("paisa", "payout", "payment", "money", "order", "track", "status", "delivery", "kahan")):
                answer_parts.append(
                    f"Order {oid_display} ({order_doc.get('product_title', 'ODOP Craft')}): "
                    f"Status is '{o_st}' and payment status is '{p_st}'."
                )
        else:
            prof = await db["seller_payout_profiles"].find_one({"artisan_id": str(order_doc.get("artisan_id") or "")})
            diag = _diagnose_order_payout(order_doc, prof)
            facts.append(f"Order {oid_display}: {order_doc.get('status') or order_doc.get('order_status') or 'placed'} | Payment: {order_doc.get('payment_status')} | Stage: {diag['stage']}")
            if any(k in q_lower for k in ("paisa", "payout", "payment", "money", "bank", "dbt", "order", "track", "status", "delivery", "kahan")):
                answer_parts.append(f"Order {oid_display} ({order_doc.get('product_title', 'ODOP Craft')}): {diag['reason']}")

    if any(k in q_lower for k in ("gst", "invoice", "bill", "receipt")):
        answer_parts.append(
            "Aapka official 5% GST Invoice (CGST 2.5% + SGST 2.5%) aapke Orders section mein 'Download GST Invoice' button par 24/7 available hai."
        )
    if any(k in q_lower for k in ("qr", "passport", "gi", "verify")):
        answer_parts.append(
            "GI QR Passport tab issue hota hai jab aapka District DIC Officer aapka craft batch verify aur approve karta hai. Approve hote hi Seller Studio mein QR download ready ho jata hai."
        )
    if any(k in q_lower for k in ("kyc", "bank", "upi", "ifsc")):
        answer_parts.append(
            "Bank/UPI details update karne ke baad safety ke liye Maker-Checker Officer Bank KYC approval lagta hai — approve hote hi 0% commission DBT payout unlock ho jata hai."
        )

    if needs_escalation or not answer_parts:
        answer_parts.append(
            "Ye case District Officer ke review ke liye eligible hai. Aap 'Escalate to District Officer' dabakar turant ticket raise kar sakte hain — hamara Round-Robin Load Balancer isse sabse free District Officer ko assign kar dega."
        )
        return {
            "resolved_by_ai": False,
            "should_escalate": True,
            "answer": " ".join(answer_parts),
            "diagnostic_facts": facts,
        }

    return {
        "resolved_by_ai": True,
        "should_escalate": False,
        "answer": " ".join(answer_parts),
        "diagnostic_facts": facts,
    }


# ==================== 3. MULTI-OFFICER WORKLOAD & AVAILABILITY ====================


@router.get("/api/officer/team/workload")
async def get_officer_team_workload(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """Returns district officer roster, live case split, SLA overdue count, and current officer's settings."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"officer_workload:{uid}", max_requests=60, window_seconds=60)
    db = get_db()
    now = datetime.now(timezone.utc)

    officers = await db["users"].find(
        {"role": "verifier", "district_id": district_id, "is_active": {"$ne": False}},
        {"_id": 1, "full_name": 1, "email": 1, "availability_status": 1, "auto_shield_enabled": 1},
    ).to_list(length=50)

    roster = []
    my_availability = str(user.get("availability_status") or "available")
    my_auto_shield = bool(user.get("auto_shield_enabled", False))
    for off in officers:
        oid = str(off["_id"])
        open_cnt = await db["support_tickets"].count_documents(
            {"district_id": district_id, "assigned_officer_id": oid, "status": "open"}
        )
        overdue_cnt = await db["support_tickets"].count_documents(
            {
                "district_id": district_id,
                "assigned_officer_id": oid,
                "status": "open",
                "sla_due_at": {"$lt": now},
            }
        )
        if oid == uid:
            my_availability = str(off.get("availability_status") or "available")
            my_auto_shield = bool(off.get("auto_shield_enabled", False))
        roster.append(
            {
                "officer_id": oid,
                "full_name": str(off.get("full_name") or "District Officer"),
                "availability_status": str(off.get("availability_status") or "available"),
                "open_tickets": open_cnt,
                "overdue_tickets": overdue_cnt,
                "is_me": oid == uid,
            }
        )

    unassigned_cnt = await db["support_tickets"].count_documents(
        {"district_id": district_id, "status": "open", "assigned_officer_id": {"$in": [None, ""]}}
    )
    return {
        "district_id": district_id,
        "my_availability_status": my_availability,
        "my_auto_shield_enabled": my_auto_shield,
        "unassigned_open_tickets": unassigned_cnt,
        "officers": roster,
    }


@router.patch("/api/officer/profile/availability")
async def update_officer_availability(
    payload: AvailabilityUpdateRequest,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """
    Toggles Officer 'available' vs 'on_leave' status and/or 'auto_shield_enabled'.
    When switching to 'on_leave', automatically reassigns open tickets to another available district officer.
    """
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"officer_avail:{uid}", max_requests=20, window_seconds=60)
    db = get_db()
    now = datetime.now(timezone.utc)

    update_fields: Dict[str, Any] = {"updated_at": now}
    if payload.availability_status is not None:
        update_fields["availability_status"] = payload.availability_status
    if payload.auto_shield_enabled is not None:
        update_fields["auto_shield_enabled"] = payload.auto_shield_enabled

    await db["users"].update_one({"_id": uid}, {"$set": update_fields})

    reassigned_count = 0
    if payload.availability_status == "on_leave":
        next_officer = await pick_least_loaded_officer(db, district_id)
        if next_officer["officer_id"] and next_officer["officer_id"] != uid:
            res = await db["support_tickets"].update_many(
                {"district_id": district_id, "assigned_officer_id": uid, "status": "open"},
                {
                    "$set": {
                        "assigned_officer_id": next_officer["officer_id"],
                        "assigned_officer_name": next_officer["officer_name"],
                        "updated_at": now,
                    }
                },
            )
            reassigned_count = int(res.modified_count)

    await append_audit_event(
        event_type="OFFICER_STATUS_UPDATED",
        entity_type="user",
        entity_id=uid,
        actor_user_id=uid,
        metadata={
            "district_id": district_id,
            "availability_status": payload.availability_status,
            "auto_shield_enabled": payload.auto_shield_enabled,
            "reassigned_tickets": reassigned_count,
        },
    )
    return {
        "district_id": district_id,
        "availability_status": payload.availability_status or str(user.get("availability_status") or "available"),
        "auto_shield_enabled": (
            payload.auto_shield_enabled
            if payload.auto_shield_enabled is not None
            else bool(user.get("auto_shield_enabled", False))
        ),
        "reassigned_tickets": reassigned_count,
    }


# ==================== 4. 24/7 AI SECURITY SENTINEL & 1-CLICK 4-LOCK CONTAINMENT ====================


@router.get("/api/officer/security/incidents")
async def list_security_incidents(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """Lists district-scoped real-time security threats for the 24/7 Officer Sentinel."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"sentinel_list:{uid}", max_requests=90, window_seconds=60)
    db = get_db()

    docs = await db["security_incidents"].find({"district_id": district_id}).sort(
        "last_seen_at", DESCENDING
    ).limit(40).to_list(length=40)

    items = []
    open_high = 0
    contained = 0
    for d in docs:
        st = str(d.get("status") or "open")
        sev = str(d.get("severity") or "MEDIUM")
        if st == "open" and sev in ("HIGH", "CRITICAL"):
            open_high += 1
        if st == "contained":
            contained += 1
        items.append(
            {
                "incident_id": str(d["_id"]),
                "district_id": str(d.get("district_id") or district_id),
                "attack_type": str(d.get("attack_type") or "suspicious_activity"),
                "severity": sev,
                "status": st,
                "hit_count": int(d.get("hit_count") or 1),
                "source_ip_hash": str(d.get("source_ip_hash") or "unknown")[:16],
                "device_tag": str(d.get("device_tag") or "DEV-UNKNOWN"),
                "target_user_id": d.get("target_user_id"),
                "target_email": d.get("target_email"),
                "summary": str(d.get("summary") or ""),
                "ai_recommendation": str(d.get("ai_recommendation") or ""),
                "containment_actions": list(d.get("containment_actions") or []),
                "last_seen_at": d["last_seen_at"].isoformat() if isinstance(d.get("last_seen_at"), datetime) else None,
            }
        )

    return {
        "district_id": district_id,
        "open_high_critical_count": open_high,
        "contained_count": contained,
        "auto_shield_enabled": bool(user.get("auto_shield_enabled", False)),
        "incidents": items,
    }


async def _execute_4lock_containment(
    *,
    db,
    incident: Dict[str, Any],
    officer: Dict[str, Any],
    officer_device_hash: str,
    remarks: str,
) -> Dict[str, Any]:
    """
    Executes the 4-Lock Security Containment with HARD Self-Lockout Protection.
    1. Force-logout target user (token_version += 1)
    2. Permanently block attacker device_hash in device_registry
    3. Freeze target artisan's payout profile (dbt_verified=False, payout_frozen=True)
    4. Seal containment in SHA-256 immutable audit ledger
    """
    officer_id = str(officer["_id"])
    district_id = _require_officer_district(officer)
    target_uid = incident.get("target_user_id")
    inc_device_hash = incident.get("device_hash")

    # MANDATORY SELF-LOCKOUT GUARD: Officer can NEVER lock themselves, another verifier, or their own laptop!
    if target_uid and str(target_uid) == officer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SELF_LOCKOUT_BLOCKED: Cannot execute containment against your own Officer account.",
        )
    if inc_device_hash and str(inc_device_hash) == str(officer_device_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="SELF_LOCKOUT_BLOCKED: Cannot block the Officer's own active device/laptop.",
        )

    target_user = None
    if target_uid:
        target_user = await db["users"].find_one({"_id": str(target_uid)}, {"_id": 1, "role": 1, "district_id": 1})
        if target_user and str(target_user.get("role")) == "verifier":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="SELF_LOCKOUT_BLOCKED: Pre-provisioned District Officer accounts cannot be locked via Sentinel.",
            )
        if target_user and target_user.get("district_id") and str(target_user.get("district_id")).strip().upper() != district_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="CROSS_DISTRICT_LOCK_BLOCKED: Cannot execute containment on a user outside your district jurisdiction.",
            )

    now = datetime.now(timezone.utc)
    actions_taken: List[str] = []

    # LOCK 1: Force-Logout via token_version bump (defaults to 0 -> 1)
    if target_user is not None:
        await db["users"].update_one(
            {"_id": str(target_uid)},
            {"$inc": {"token_version": 1}, "$set": {"updated_at": now}},
        )
        actions_taken.append("JWT_SESSIONS_REVOKED (token_version incremented)")

    # LOCK 2: Block attacker device_hash (never blocks officer device)
    if inc_device_hash and str(inc_device_hash) != str(officer_device_hash):
        await db["device_registry"].update_one(
            {"device_hash": str(inc_device_hash)},
            {
                "$set": {
                    "status": "blocked",
                    "block_reason": f"Contained by District Officer Sentinel ({incident.get('attack_type')})",
                    "blocked_at": now,
                    "updated_at": now,
                },
                "$setOnInsert": {
                    "device_hash": str(inc_device_hash),
                    "created_at": now,
                    "violations": 3,
                },
            },
            upsert=True,
        )
        actions_taken.append(f"DEVICE_BLOCKED ({incident.get('device_tag', 'DEV-BLOCKED')})")

    # LOCK 3: Freeze Artisan Bank KYC & DBT Payout
    if target_uid:
        artisan = await db["artisans"].find_one({"user_id": str(target_uid)}, {"_id": 1})
        if artisan:
            res_prof = await db["seller_payout_profiles"].update_one(
                {"artisan_id": str(artisan["_id"])},
                {"$set": {"dbt_verified": False, "payout_frozen": True, "updated_at": now}},
            )
            if res_prof.matched_count > 0:
                actions_taken.append("ARTISAN_PAYOUT_FROZEN (dbt_verified=False, payout_frozen=True)")

    if not actions_taken:
        actions_taken.append("THREAT_SIGNATURE_QUARANTINED (IP hash flagged & sealed)")

    # LOCK 4: Mark incident contained + seal in SHA-256 Audit Chain
    await db["security_incidents"].update_one(
        {"_id": incident["_id"]},
        {
            "$set": {
                "status": "contained",
                "contained_by": officer_id,
                "contained_at": now,
                "officer_remarks": remarks,
                "containment_actions": actions_taken,
            }
        },
    )
    await append_audit_event(
        event_type="SECURITY_INCIDENT_CONTAINED",
        entity_type="security_incident",
        entity_id=str(incident["_id"]),
        actor_user_id=officer_id,
        metadata={
            "district_id": district_id,
            "attack_type": str(incident.get("attack_type") or ""),
            "actions": actions_taken,
            "remarks": remarks,
        },
    )
    return {
        "incident_id": str(incident["_id"]),
        "status": "contained",
        "containment_actions": actions_taken,
    }


@router.post("/api/officer/security/incidents/{incident_id}/contain")
async def contain_security_incident(
    payload: ContainIncidentRequest,
    request: Request,
    response: Response,
    incident_id: str = Path(..., pattern=_INCIDENT_ID_RE),
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """1-Click Permission-Based 4-Lock Containment for a specific security incident."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"sentinel_contain:{uid}", max_requests=25, window_seconds=60)
    db = get_db()

    incident = await db["security_incidents"].find_one({"_id": incident_id, "district_id": district_id})
    if incident is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Security incident not found in your district.")
    if incident.get("status") == "contained":
        return {
            "incident_id": incident_id,
            "status": "contained",
            "containment_actions": list(incident.get("containment_actions") or []),
            "message": "Incident was already contained.",
        }

    officer_device_hash = extract_device_hash(request)
    return await _execute_4lock_containment(
        db=db,
        incident=incident,
        officer=user,
        officer_device_hash=officer_device_hash,
        remarks=payload.officer_remarks,
    )


@router.post("/api/officer/security/incidents/contain-all")
async def contain_all_open_incidents(
    request: Request,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """1-Click 'Auto-Fix All Active Threats' for all open HIGH/CRITICAL incidents in officer's district."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"sentinel_contain_all:{uid}", max_requests=10, window_seconds=60)
    db = get_db()

    open_incidents = await db["security_incidents"].find(
        {"district_id": district_id, "status": "open", "severity": {"$in": ["HIGH", "CRITICAL"]}}
    ).limit(20).to_list(length=20)

    officer_device_hash = extract_device_hash(request)
    contained_ids: List[str] = []
    skipped_self_guard = 0

    for inc in open_incidents:
        try:
            res = await _execute_4lock_containment(
                db=db,
                incident=inc,
                officer=user,
                officer_device_hash=officer_device_hash,
                remarks="Batch 1-Click Auto-Fix All Active Threats executed by District Officer.",
            )
            contained_ids.append(res["incident_id"])
        except HTTPException:
            skipped_self_guard += 1

    return {
        "district_id": district_id,
        "contained_count": len(contained_ids),
        "contained_ids": contained_ids,
        "skipped_self_lockout_guard": skipped_self_guard,
    }


@router.post("/api/officer/security/incidents/simulate-demo")
async def simulate_demo_threat(
    request: Request,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """
    Safe Sandbox-Only Demo Threat Trigger (disabled when live production sandbox gate is off).
    Lets judges test live Hindi/English Voice Alert + 1-Click 4-Lock Auto-Contain using a synthetic
    attacker device hash (NEVER uses officer's real device hash or user ID).
    """
    _set_no_cache_headers(response)
    settings = get_settings()
    if settings.APP_ENV == "production" and not settings.sandbox_payments_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo threat simulation is disabled in strict live production mode.",
        )

    uid = str(user["_id"])
    district_id = _require_officer_district(user)
    check_rate_limit(f"sentinel_sim:{uid}", max_requests=10, window_seconds=60)

    synthetic_dev_hash = f"simdev_{uuid.uuid4().hex[:32]}"
    synthetic_ip_hash = f"simip_{uuid.uuid4().hex[:16]}"
    inc_id = await record_security_incident(
        district_id=district_id,
        attack_type="bank_hijack_bot_probe",
        severity="CRITICAL",
        summary=(
            f"Simulated Demo Threat: Rapid unauthorized bank-change + payout probe detected in {district_id} "
            "from untrusted bot device."
        ),
        source_ip_hash=synthetic_ip_hash,
        device_hash=synthetic_dev_hash,
        target_user_id=None,
        target_email="demo.attacker@untrusted.test",
        ai_recommendation=(
            "CRITICAL: Bot attempted unauthorized bank KYC override. Click 'Contain & Lock' to block "
            "attacker device and seal forensic event in SHA-256 ledger."
        ),
        metadata={"simulated": True, "triggered_by": uid},
    )
    return {
        "incident_id": inc_id,
        "district_id": district_id,
        "message": "Sandbox demo threat triggered. Sentinel Voice Alert & 1-Click Contain ready.",
    }
