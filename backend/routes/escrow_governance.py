"""Phase 4: Government ODOP Escrow -> 0% Commission DBT Settlement, Dispute Resolution & Officer-Seller Support.

Red-Team Security Guarantees:
1. AES-256-GCM Bank Account Encryption: plaintext account numbers are NEVER stored or returned; API only exposes
   masked account (`XXXX4821`), validated IFSC (`^[A-Z]{4}0[A-Z0-9]{6}$`), and validated UPI VPA.
2. Strict District-Scoped Anti-IDOR: District Officers (`verifier`) with missing `district_id` are rejected (403);
   cross-district orders, payouts, disputes, and tickets are masked as 404 Not Found.
3. Mutually Exclusive Atomic Settlement Lock: an order can transition to EITHER `settled` (DBT payout) OR `refunded`
   (buyer refund), NEVER both — enforced via atomic MongoDB `find_one_and_update` + Decimal integer paise math.
4. Strict Payout Eligibility Gate: only `delivered` orders with valid payment (`paid`, `simulated_test_paid`, or
   `pending_on_delivery` COD) and a verified Artisan Bank/UPI profile can be released for DBT payout.
   `pending_payment`, `cancelled`, `return_requested`, `refunded`, and `settled` orders are strictly blocked.
5. Tamper-Evident SHA-256 Audit Ledger (`append_audit_event`), Pydantic `extra="forbid"`, XSS/BiDi/NoSQL `$` blocking,
   `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and per-user rate limits on every endpoint.
"""

import base64
import hashlib
import hmac
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from typing import Any, Dict, List, Literal, Optional

from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import APIRouter, Depends, Header, HTTPException, Path, Query, Request, Response, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pymongo import DESCENDING
from pymongo.errors import DuplicateKeyError

from config import get_settings
from core.audit import append_audit_event
from core.device_guard import extract_device_hash, extract_ip_hash
from core.security import check_rate_limit, get_current_user, require_roles
from routes.officer_sentinel import pick_least_loaded_officer, record_security_incident
from db.mongo import get_db

router = APIRouter(tags=["Phase 4 Escrow, DBT & Officer Governance"])

_ORDER_ID_RE = r"^[A-Za-z0-9_-]{6,64}$"
_TICKET_ID_RE = r"^tkt_[A-Za-z0-9]{8,32}$"
_IFSC_RE = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
_BANK_ACC_RE = re.compile(r"^[0-9]{9,18}$")
_UPI_VPA_RE = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$")
_IDEMPOTENCY_RE = re.compile(r"^[A-Za-z0-9_-]{8,128}$")
_XSS_OR_BIDI_RE = re.compile(
    r"(?i)(?:[<>]|javascript:|vbscript:|data:text/html|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069])"
)
_GST_RATE = Decimal("0.05")
_MAX_OPEN_TICKETS_PER_ARTISAN = 20


def _set_no_cache_headers(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    response.headers["Pragma"] = "no-cache"
    response.headers["X-Content-Type-Options"] = "nosniff"


def _clean_text(val: Optional[str], block_dollar: bool = True) -> Optional[str]:
    if val is None:
        return None
    s = val.strip()
    if _XSS_OR_BIDI_RE.search(s):
        raise ValueError("Input contains disallowed script markup or control characters.")
    if block_dollar and s.startswith("$"):
        raise ValueError("Field cannot start with '$'.")
    return s


def _derive_bank_aes_key() -> bytes:
    """Derives a 32-byte AES-256-GCM key from dedicated BANK_VAULT_KEY (falls back to domain-separated JWT_SECRET)."""
    settings = get_settings()
    raw = str(getattr(settings, "BANK_VAULT_KEY", "") or "").strip() or settings.JWT_SECRET
    return hmac.new(raw.encode("utf-8"), b"odop-bharat-seller-bank-aes256gcm-v1", hashlib.sha256).digest()


def _encrypt_bank_account(account_number: str, artisan_id: str, user_id: str) -> Dict[str, str]:
    """Encrypts plaintext bank account number using AES-256-GCM with context-bound AAD."""
    key = _derive_bank_aes_key()
    nonce = secrets.token_bytes(12)
    aad = f"odop-bank-v1:{artisan_id}:{user_id}".encode("utf-8")
    ct = AESGCM(key).encrypt(nonce, account_number.encode("utf-8"), aad)
    fp = hmac.new(key, f"fp:{account_number}".encode("utf-8"), hashlib.sha256).hexdigest()
    masked = ("X" * max(4, len(account_number) - 4)) + account_number[-4:]
    return {
        "account_ciphertext_b64": base64.b64encode(ct).decode("ascii"),
        "account_nonce_b64": base64.b64encode(nonce).decode("ascii"),
        "account_fingerprint": fp,
        "account_masked": masked,
    }


async def _claim_idempotency_key(key: Optional[str], actor_user_id: str, scope: str) -> None:
    """Atomically claims an optional Idempotency-Key (24h TTL) to block replay/double-submit attacks."""
    if not key:
        return
    cleaned = key.strip()
    if not _IDEMPOTENCY_RE.match(cleaned):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Idempotency-Key header format.",
        )
    db = get_db()
    now = datetime.now(timezone.utc)
    try:
        await db["idempotency_keys"].insert_one(
            {
                "key": f"{scope}:{cleaned}",
                "actor_user_id": actor_user_id,
                "created_at": now,
                "expires_at": now + timedelta(hours=24),
            }
        )
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate request detected for this Idempotency-Key.",
        )


def _safe_decimal(val: Any, default: str = "0") -> Decimal:
    if val is None or isinstance(val, bool):
        return Decimal(default)
    try:
        d = Decimal(str(val))
        return d if d.is_finite() and d >= Decimal("0") else Decimal(default)
    except (InvalidOperation, ValueError, TypeError):
        return Decimal(default)


def _to_inr(val: Decimal) -> float:
    return float(val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _compute_order_money(order: Dict[str, Any]) -> Dict[str, Any]:
    """Server-authoritative Decimal -> integer paise math (0% platform commission)."""
    try:
        qty = max(1, int(order.get("quantity") or 1))
    except (ValueError, TypeError):
        qty = 1
    unit_dec = _safe_decimal(order.get("unit_price_inr"), "0")
    raw_total = _safe_decimal(order.get("total_amount_inr"), "0")
    subtotal = (unit_dec * Decimal(qty)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if subtotal <= Decimal("0") and raw_total > Decimal("0"):
        # If total_amount_inr was stored inclusive of 5% GST (no unit_price), back-calculate taxable subtotal safely
        if order.get("gst_amount_inr") and _safe_decimal(order.get("grand_total_inr"), "0") == raw_total:
            subtotal = (raw_total / (Decimal("1.00") + _GST_RATE)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        else:
            subtotal = raw_total.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    gst = (subtotal * _GST_RATE).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    grand = (subtotal + gst).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    subtotal_paise = int((subtotal * Decimal("100")).to_integral_value(rounding=ROUND_HALF_UP))
    gst_paise = int((gst * Decimal("100")).to_integral_value(rounding=ROUND_HALF_UP))
    return {
        "subtotal_dec": subtotal,
        "gst_dec": gst,
        "grand_dec": grand,
        "subtotal_paise": subtotal_paise,
        "gst_paise": gst_paise,
        "grand_paise": subtotal_paise + gst_paise,
    }


def _canonical_payment_status(order: Dict[str, Any]) -> str:
    """Fail-closed payment status: only COD orders default to pending_on_delivery; online orders default to pending_payment."""
    raw = str(order.get("payment_status") or "").strip().lower()
    if raw:
        return raw
    mode = str(order.get("payment_mode") or "cod").strip().lower()
    return "pending_on_delivery" if mode == "cod" else "pending_payment"


def _derive_escrow_status(order: Dict[str, Any]) -> str:
    """Computes canonical escrow_status for UI & governance ledgers."""
    settle = str(order.get("settlement_status") or "").lower()
    if settle in ("settled", "refunded"):
        return settle
    status_val = str(order.get("status") or "confirmed_pending_dispatch").lower()
    pay_status = _canonical_payment_status(order)

    if status_val == "refunded" or pay_status == "refunded":
        return "refunded"
    if status_val == "return_requested" or pay_status in ("refund_pending", "test_refund_pending"):
        return "disputed"
    if status_val in ("cancelled", "rejected"):
        return "cancelled"
    if pay_status == "pending_payment":
        return "pending_payment"
    if status_val == "delivered":
        return "eligible_for_payout"
    return "escrow_held"


def _require_officer_district(user: Dict[str, Any]) -> str:
    district_id = str(user.get("district_id") or "").strip().upper()
    if not district_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Officer account has no assigned UP district jurisdiction.",
        )
    return district_id


def _require_artisan_district(artisan: Dict[str, Any], user: Dict[str, Any]) -> str:
    district_id = str(artisan.get("district_id") or user.get("district_id") or "").strip().upper()
    if not district_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Artisan account has no assigned UP district. Complete your profile first.",
        )
    return district_id


async def _resolve_artisan(user: Dict[str, Any]) -> Dict[str, Any]:
    db = get_db()
    uid = str(user["_id"])
    artisan = await db["artisans"].find_one({"user_id": uid})
    if artisan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Artisan studio profile not found for this account.",
        )
    return artisan


# ==================== PYDANTIC SCHEMAS (STRICT extra="forbid") ====================


class SellerPayoutProfileRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    account_holder_name: str = Field(..., min_length=2, max_length=80)
    bank_name: str = Field(..., min_length=2, max_length=80)
    account_number: Optional[str] = Field(default=None, min_length=9, max_length=18)
    ifsc_code: str = Field(..., min_length=11, max_length=11)
    upi_vpa: Optional[str] = Field(default=None, max_length=100)

    @field_validator("account_holder_name", "bank_name")
    @classmethod
    def check_names(cls, v: str) -> str:
        return _clean_text(v, block_dollar=True) or v

    @field_validator("account_number")
    @classmethod
    def check_account_number(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        digits = re.sub(r"\s+", "", v)
        if not _BANK_ACC_RE.match(digits):
            raise ValueError("Bank account number must be 9 to 18 digits.")
        return digits

    @field_validator("ifsc_code")
    @classmethod
    def check_ifsc(cls, v: str) -> str:
        code = v.upper()
        if not _IFSC_RE.match(code):
            raise ValueError("Invalid IFSC code format (example: SBIN0001234).")
        return code

    @field_validator("upi_vpa")
    @classmethod
    def check_upi(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        if not _UPI_VPA_RE.match(v):
            raise ValueError("Invalid UPI ID format (example: artisan@oksbi).")
        return v.lower()


class DbtReleaseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    officer_remarks: Optional[str] = Field(default=None, max_length=240)

    @field_validator("officer_remarks")
    @classmethod
    def check_remarks(cls, v: Optional[str]) -> Optional[str]:
        return _clean_text(v, block_dollar=True)


class DisputeResolveRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    action: Literal["approve_refund", "release_to_artisan"]
    resolution_notes: str = Field(..., min_length=5, max_length=300)

    @field_validator("resolution_notes")
    @classmethod
    def check_notes(cls, v: str) -> str:
        return _clean_text(v, block_dollar=True) or v


class SupportTicketCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    category: Literal["payout_escrow", "kyc_gi", "subsidy", "order_dispute", "general"] = "general"
    subject: str = Field(..., min_length=4, max_length=120)
    message: str = Field(..., min_length=8, max_length=1000)

    @field_validator("subject", "message")
    @classmethod
    def check_ticket_text(cls, v: str) -> str:
        return _clean_text(v, block_dollar=True) or v


class SupportTicketReplyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    message: str = Field(..., min_length=2, max_length=1000)
    mark_resolved: bool = False

    @field_validator("message")
    @classmethod
    def check_reply(cls, v: str) -> str:
        return _clean_text(v, block_dollar=True) or v


class DistrictNoticeCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    title: str = Field(..., min_length=4, max_length=140)
    body: str = Field(..., min_length=8, max_length=1200)
    priority: Literal["normal", "important", "urgent"] = "normal"

    @field_validator("title", "body")
    @classmethod
    def check_notice(cls, v: str) -> str:
        return _clean_text(v, block_dollar=True) or v


# ==================== 1. SELLER BANK / UPI PAYOUT PROFILE & 3-BOX LEDGER ====================


@router.get("/api/seller/payout-profile")
async def get_seller_payout_profile(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> Dict[str, Any]:
    """Returns masked Bank/IFSC & UPI payout profile (never returns encrypted blob or plaintext account)."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"seller_payout_read:{uid}", max_requests=60, window_seconds=60)
    artisan = await _resolve_artisan(user)
    db = get_db()
    doc = await db["seller_payout_profiles"].find_one(
        {"artisan_id": str(artisan["_id"])},
        {"account_ciphertext_b64": 0, "account_nonce_b64": 0, "account_fingerprint": 0},
    )
    if doc is None:
        return {
            "configured": False,
            "account_holder_name": user.get("full_name") or "",
            "bank_name": "",
            "account_masked": "",
            "ifsc_code": "",
            "upi_vpa": "",
            "dbt_verified": False,
        }
    return {
        "configured": True,
        "account_holder_name": str(doc.get("account_holder_name") or ""),
        "bank_name": str(doc.get("bank_name") or ""),
        "account_masked": str(doc.get("account_masked") or ""),
        "ifsc_code": str(doc.get("ifsc_code") or ""),
        "upi_vpa": str(doc.get("upi_vpa") or ""),
        "dbt_verified": bool(doc.get("dbt_verified", False)),
        "verification_status": str(doc.get("verification_status") or ("verified" if doc.get("dbt_verified") else "pending_officer_review")),
        "updated_at": doc["updated_at"].isoformat() if isinstance(doc.get("updated_at"), datetime) else None,
    }


@router.put("/api/seller/payout-profile")
async def upsert_seller_payout_profile(
    payload: SellerPayoutProfileRequest,
    request: Request,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> Dict[str, Any]:
    """Stores AES-256-GCM encrypted bank account + IFSC + UPI for 0% commission DBT payouts."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"seller_payout_write:{uid}", max_requests=10, window_seconds=300)
    artisan = await _resolve_artisan(user)
    artisan_id = str(artisan["_id"])
    db = get_db()

    existing = await db["seller_payout_profiles"].find_one({"artisan_id": artisan_id})
    if not payload.account_number and existing is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Bank account number is required when setting up your payout profile for the first time.",
        )

    now = datetime.now(timezone.utc)
    district_id = _require_artisan_district(artisan, user)
    update_doc: Dict[str, Any] = {
        "artisan_id": artisan_id,
        "user_id": uid,
        "district_id": district_id,
        "account_holder_name": payload.account_holder_name,
        "bank_name": payload.bank_name,
        "ifsc_code": payload.ifsc_code,
        "upi_vpa": payload.upi_vpa,
        "dbt_verified": False,
        "verification_status": "pending_officer_review",
        "encryption_alg": "AES-256-GCM",
        "updated_at": now,
    }
    if payload.account_number:
        enc = _encrypt_bank_account(payload.account_number, artisan_id=artisan_id, user_id=uid)
        update_doc.update(enc)
        masked = enc["account_masked"]
    else:
        masked = str((existing or {}).get("account_masked") or "")

    await db["seller_payout_profiles"].update_one(
        {"artisan_id": artisan_id},
        {"$set": update_doc, "$setOnInsert": {"created_at": now}},
        upsert=True,
    )
    if existing is not None and (
        existing.get("account_masked") != masked or existing.get("ifsc_code") != payload.ifsc_code
    ):
        await record_security_incident(
            district_id=district_id,
            attack_type="bank_account_changed",
            severity="HIGH",
            summary=(
                f"Artisan {artisan.get('display_name', artisan_id)} changed payout bank account "
                f"from {existing.get('account_masked')} to {masked} ({payload.ifsc_code}). "
                "DBT auto-locked pending Maker-Checker Officer Bank KYC."
            ),
            source_ip_hash=extract_ip_hash(request),
            device_hash=extract_device_hash(request),
            target_user_id=uid,
            target_email=str(user.get("email") or ""),
            ai_recommendation=(
                "Verify directly with artisan before approving Bank KYC. If unauthorized, click "
                "'Contain & Lock' to force-logout attacker and freeze payouts."
            ),
        )
    await append_audit_event(
        event_type="SELLER_PAYOUT_PROFILE_UPDATED",
        entity_type="artisan",
        entity_id=artisan_id,
        actor_user_id=uid,
        metadata={"ifsc_code": payload.ifsc_code, "account_masked": masked, "has_upi": bool(payload.upi_vpa)},
    )
    return {
        "status": "saved",
        "configured": True,
        "account_holder_name": payload.account_holder_name,
        "bank_name": payload.bank_name,
        "account_masked": masked,
        "ifsc_code": payload.ifsc_code,
        "upi_vpa": payload.upi_vpa or "",
        "dbt_verified": False,
        "verification_status": "pending_officer_review",
    }


@router.get("/api/seller/earnings-ledger")
async def get_seller_earnings_ledger(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> Dict[str, Any]:
    """3-Box Seller Earnings Ledger computed via exact Decimal (0% platform commission)."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"seller_ledger:{uid}", max_requests=60, window_seconds=60)
    artisan = await _resolve_artisan(user)
    artisan_id = str(artisan["_id"])
    db = get_db()

    payout_prof = await db["seller_payout_profiles"].find_one(
        {"artisan_id": artisan_id},
        {"account_masked": 1, "ifsc_code": 1, "upi_vpa": 1, "bank_name": 1},
    )
    orders = (
        await db["orders"]
        .find({"artisan_id": artisan_id})
        .sort("created_at", DESCENDING)
        .limit(100)
        .to_list(length=100)
    )

    escrow_held = Decimal("0.00")
    ready_for_dbt = Decimal("0.00")
    settled_dbt = Decimal("0.00")
    gst_govt_ledger = Decimal("0.00")
    entries: List[Dict[str, Any]] = []

    for o in orders:
        money = _compute_order_money(o)
        escrow_st = _derive_escrow_status(o)
        if escrow_st == "escrow_held":
            escrow_held += money["subtotal_dec"]
            gst_govt_ledger += money["gst_dec"]
        elif escrow_st == "eligible_for_payout":
            ready_for_dbt += money["subtotal_dec"]
            gst_govt_ledger += money["gst_dec"]
        elif escrow_st == "settled":
            settled_dbt += money["subtotal_dec"]
            gst_govt_ledger += money["gst_dec"]

        entries.append(
            {
                "order_id": str(o["_id"]),
                "product_title": str(o.get("product_title") or "ODOP Craft"),
                "quantity": int(o.get("quantity") or 1),
                "order_status": str(o.get("status") or "confirmed_pending_dispatch"),
                "payment_mode": str(o.get("payment_mode") or "cod"),
                "payment_status": str(o.get("payment_status") or "pending_on_delivery"),
                "escrow_status": escrow_st,
                "artisan_payout_inr": _to_inr(money["subtotal_dec"]),
                "gst_inr": _to_inr(money["gst_dec"]),
                "pfms_utr": o.get("pfms_utr"),
                "refund_ref": o.get("refund_ref"),
                "settled_at": o["settled_at"].isoformat() if isinstance(o.get("settled_at"), datetime) else None,
            }
        )

    return {
        "artisan_id": artisan_id,
        "platform_commission_pct": 0.0,
        "payout_profile_configured": payout_prof is not None,
        "account_masked": (payout_prof or {}).get("account_masked") or "",
        "ifsc_code": (payout_prof or {}).get("ifsc_code") or "",
        "escrow_held_inr": _to_inr(escrow_held),
        "ready_for_dbt_inr": _to_inr(ready_for_dbt),
        "settled_dbt_inr": _to_inr(settled_dbt),
        "gst_govt_ledger_inr": _to_inr(gst_govt_ledger),
        "entries": entries[:40],
    }


# ==================== 2. DISTRICT OFFICER KPI, ESCROW DBT & DISPUTE RESOLUTION ====================


@router.get("/api/officer/governance/summary")
async def get_officer_governance_summary(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """District-scoped KPI summary bar for UP District DIC Officers."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"officer_gov_sum:{uid}", max_requests=60, window_seconds=60)
    district_id = _require_officer_district(user)
    db = get_db()

    orders = (
        await db["orders"]
        .find({"district_id": district_id})
        .sort("created_at", DESCENDING)
        .limit(500)
        .to_list(length=500)
    )

    gmv = Decimal("0.00")
    gst_ledger = Decimal("0.00")
    escrow_held = Decimal("0.00")
    ready_dbt = Decimal("0.00")
    dbt_settled = Decimal("0.00")
    open_disputes = 0

    for o in orders:
        money = _compute_order_money(o)
        escrow_st = _derive_escrow_status(o)
        if escrow_st not in ("cancelled", "refunded", "pending_payment"):
            gmv += money["grand_dec"]
            gst_ledger += money["gst_dec"]
        if escrow_st == "escrow_held":
            escrow_held += money["subtotal_dec"]
        elif escrow_st == "eligible_for_payout":
            ready_dbt += money["subtotal_dec"]
        elif escrow_st == "settled":
            dbt_settled += money["subtotal_dec"]
        elif escrow_st == "disputed":
            open_disputes += 1

    open_tickets = await db["support_tickets"].count_documents({"district_id": district_id, "status": "open"})
    pending_batches = await db["product_batches"].count_documents(
        {"district_id": district_id, "lifecycle_status": "submitted"}
    )

    return {
        "district_id": district_id,
        "district_gmv_inr": _to_inr(gmv),
        "gst_ledger_inr": _to_inr(gst_ledger),
        "escrow_held_inr": _to_inr(escrow_held),
        "ready_for_dbt_inr": _to_inr(ready_dbt),
        "dbt_settled_inr": _to_inr(dbt_settled),
        "open_disputes_count": open_disputes,
        "open_tickets_count": open_tickets,
        "pending_batches_count": pending_batches,
        "total_district_orders": len(orders),
    }


@router.get("/api/officer/escrow/queue")
async def list_officer_escrow_queue(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> List[Dict[str, Any]]:
    """Lists district-scoped orders for Escrow DBT Release and Return/Refund Dispute resolution."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"officer_escrow_q:{uid}", max_requests=60, window_seconds=60)
    district_id = _require_officer_district(user)
    db = get_db()

    orders = (
        await db["orders"]
        .find({"district_id": district_id})
        .sort("created_at", DESCENDING)
        .limit(100)
        .to_list(length=100)
    )
    artisan_ids = list({str(o.get("artisan_id") or "") for o in orders if o.get("artisan_id")})
    profiles = (
        await db["seller_payout_profiles"]
        .find({"artisan_id": {"$in": artisan_ids}}, {"artisan_id": 1, "account_masked": 1, "ifsc_code": 1, "upi_vpa": 1, "dbt_verified": 1})
        .to_list(length=200)
        if artisan_ids
        else []
    )
    prof_map = {str(p["artisan_id"]): p for p in profiles}

    out: List[Dict[str, Any]] = []
    for o in orders:
        money = _compute_order_money(o)
        escrow_st = _derive_escrow_status(o)
        aid = str(o.get("artisan_id") or "")
        prof = prof_map.get(aid)
        out.append(
            {
                "order_id": str(o["_id"]),
                "district_id": district_id,
                "product_title": str(o.get("product_title") or "ODOP Craft"),
                "artisan_id": aid,
                "artisan_name": str(o.get("artisan_name") or "UP Artisan"),
                "buyer_name": str(o.get("buyer_name") or "Verified Buyer"),
                "order_status": str(o.get("status") or "confirmed_pending_dispatch"),
                "payment_mode": str(o.get("payment_mode") or "cod"),
                "payment_status": str(o.get("payment_status") or "pending_on_delivery"),
                "escrow_status": escrow_st,
                "artisan_payout_inr": _to_inr(money["subtotal_dec"]),
                "gst_inr": _to_inr(money["gst_dec"]),
                "grand_total_inr": _to_inr(money["grand_dec"]),
                "payout_profile_ready": prof is not None,
                "payout_profile_verified": bool((prof or {}).get("dbt_verified", False)),
                "account_masked": (prof or {}).get("account_masked") or "",
                "ifsc_code": (prof or {}).get("ifsc_code") or "",
                "pfms_utr": o.get("pfms_utr"),
                "refund_ref": o.get("refund_ref"),
                "return_reason": o.get("return_reason"),
                "cancel_reason": o.get("cancel_reason"),
                "packing_seal_code": o.get("packing_seal_code"),
                "created_at": o["created_at"].isoformat() if isinstance(o.get("created_at"), datetime) else None,
            }
        )
    return out


@router.post("/api/officer/artisans/{artisan_id}/verify-payout-profile")
async def verify_artisan_payout_profile(
    response: Response,
    artisan_id: str = Path(..., pattern=_ORDER_ID_RE),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """District-scoped Maker-Checker Bank KYC approval required before 0% DBT payout release."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"officer_bank_kyc:{uid}", max_requests=30, window_seconds=60)
    district_id = _require_officer_district(user)
    db = get_db()

    artisan = await db["artisans"].find_one({"_id": artisan_id, "district_id": district_id})
    if artisan is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Artisan not found in your district.")

    prof = await db["seller_payout_profiles"].find_one(
        {"artisan_id": artisan_id},
        {"account_masked": 1, "ifsc_code": 1, "dbt_verified": 1},
    )
    if prof is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Artisan has not submitted a Bank/IFSC payout profile yet.",
        )

    await _claim_idempotency_key(idempotency_key, uid, scope=f"officer_bank_kyc:{artisan_id}")
    now = datetime.now(timezone.utc)
    await db["seller_payout_profiles"].update_one(
        {"artisan_id": artisan_id},
        {
            "$set": {
                "district_id": district_id,
                "dbt_verified": True,
                "payout_frozen": False,
                "verification_status": "verified",
                "verified_by_officer_id": uid,
                "verified_at": now,
                "updated_at": now,
            }
        },
    )
    await append_audit_event(
        event_type="OFFICER_ARTISAN_BANK_KYC_VERIFIED",
        entity_type="artisan",
        entity_id=artisan_id,
        actor_user_id=uid,
        metadata={
            "district_id": district_id,
            "account_masked": str(prof.get("account_masked") or ""),
            "ifsc_code": str(prof.get("ifsc_code") or ""),
        },
    )
    return {
        "artisan_id": artisan_id,
        "district_id": district_id,
        "dbt_verified": True,
        "verification_status": "verified",
        "account_masked": str(prof.get("account_masked") or ""),
        "ifsc_code": str(prof.get("ifsc_code") or ""),
        "verified_at": now.isoformat(),
    }


@router.post("/api/officer/escrow/{order_id}/release-dbt")
async def release_dbt_payout_to_artisan(
    payload: DbtReleaseRequest,
    response: Response,
    order_id: str = Path(..., pattern=_ORDER_ID_RE),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """Atomic 0% Commission DBT payout release strictly scoped to Officer's district."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"officer_dbt_rel:{uid}", max_requests=20, window_seconds=60)
    district_id = _require_officer_district(user)
    db = get_db()

    order = await db["orders"].find_one({"_id": order_id, "district_id": district_id})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found in your district.")

    if str(order.get("status") or "") != "delivered":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="DBT payout can only be released after order delivery is confirmed.",
        )

    pay_status = _canonical_payment_status(order)
    if pay_status == "simulated_test_paid" and not get_settings().sandbox_payments_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Simulated test payments cannot be settled via DBT when sandbox mode is disabled.",
        )
    if pay_status not in ("paid", "simulated_test_paid", "cod_collected"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Order payment status '{pay_status}' is not eligible for DBT payout (COD cash must be collected first).",
        )

    artisan_id = str(order.get("artisan_id") or "")
    payout_prof = await db["seller_payout_profiles"].find_one(
        {"artisan_id": artisan_id},
        {"account_masked": 1, "ifsc_code": 1, "upi_vpa": 1, "dbt_verified": 1, "payout_frozen": 1},
    )
    if payout_prof is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Artisan has not configured a Bank/IFSC or UPI payout profile yet.",
        )
    if bool(payout_prof.get("payout_frozen", False)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Artisan payout profile is frozen by Security Sentinel containment. Re-verify Bank KYC to unlock.",
        )
    if not bool(payout_prof.get("dbt_verified", False)):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Artisan Bank/UPI profile is pending District Officer Bank KYC verification. Approve Bank KYC first.",
        )

    money = _compute_order_money(order)
    if money["subtotal_paise"] <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid payout amount.")

    await _claim_idempotency_key(idempotency_key, uid, scope=f"officer_dbt:{order_id}")

    now = datetime.now(timezone.utc)
    pfms_utr = f"PFMS-TEST-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"

    # Mutually exclusive atomic settlement lock: ONLY verified paid / sandbox_paid / cod_collected allowed
    allowed_pay = ["paid", "cod_collected"] + (["simulated_test_paid"] if get_settings().sandbox_payments_enabled else [])
    updated = await db["orders"].find_one_and_update(
        {
            "_id": order_id,
            "district_id": district_id,
            "status": "delivered",
            "payment_status": {"$in": allowed_pay},
            "settlement_status": {"$nin": ["settled", "refunded"]},
        },
        {
            "$set": {
                "settlement_status": "settled",
                "escrow_status": "settled",
                "pfms_utr": pfms_utr,
                "settled_amount_paise": money["subtotal_paise"],
                "settled_amount_inr": _to_inr(money["subtotal_dec"]),
                "gst_govt_ledger_paise": money["gst_paise"],
                "settled_to_account_masked": str(payout_prof.get("account_masked") or ""),
                "settled_to_ifsc": str(payout_prof.get("ifsc_code") or ""),
                "settled_by_officer_id": uid,
                "settlement_remarks": payload.officer_remarks,
                "settled_at": now,
                "updated_at": now,
            }
        },
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order was already settled, refunded, or modified concurrently.",
        )

    await append_audit_event(
        event_type="OFFICER_DBT_PAYOUT_RELEASED",
        entity_type="order",
        entity_id=order_id,
        actor_user_id=uid,
        metadata={
            "district_id": district_id,
            "artisan_id": artisan_id,
            "settled_amount_paise": money["subtotal_paise"],
            "pfms_utr": pfms_utr,
            "mode": "sandbox_pfms_test",
        },
    )
    return {
        "order_id": order_id,
        "escrow_status": "settled",
        "settlement_status": "settled",
        "pfms_utr": pfms_utr,
        "settled_amount_inr": _to_inr(money["subtotal_dec"]),
        "account_masked": str(payout_prof.get("account_masked") or ""),
        "settled_at": now.isoformat(),
    }


@router.post("/api/officer/disputes/{order_id}/resolve")
async def resolve_order_dispute(
    payload: DisputeResolveRequest,
    response: Response,
    order_id: str = Path(..., pattern=_ORDER_ID_RE),
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    """Atomic mutually-exclusive dispute resolution: Approve Buyer Refund OR Release to Artisan."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"officer_dispute:{uid}", max_requests=20, window_seconds=60)
    district_id = _require_officer_district(user)
    db = get_db()

    order = await db["orders"].find_one({"_id": order_id, "district_id": district_id})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found in your district.")

    if str(order.get("settlement_status") or "") in ("settled", "refunded"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order settlement is already finalized (settled or refunded).",
        )

    escrow_st = _derive_escrow_status(order)
    if escrow_st != "disputed":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only orders with an active return request or pending refund can be resolved here.",
        )

    now = datetime.now(timezone.utc)
    money = _compute_order_money(order)

    if payload.action == "approve_refund":
        await _claim_idempotency_key(idempotency_key, uid, scope=f"officer_dispute:{order_id}")
        refund_ref = f"RFD-ODOP-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:8].upper()}"
        updated = await db["orders"].find_one_and_update(
            {
                "_id": order_id,
                "district_id": district_id,
                "settlement_status": {"$nin": ["settled", "refunded"]},
                "$or": [
                    {"status": "return_requested"},
                    {"payment_status": {"$in": ["refund_pending", "test_refund_pending"]}},
                ],
            },
            {
                "$set": {
                    "status": "refunded",
                    "payment_status": "refunded",
                    "settlement_status": "refunded",
                    "escrow_status": "refunded",
                    "refund_ref": refund_ref,
                    "refund_amount_paise": money["grand_paise"],
                    "dispute_resolution_notes": payload.resolution_notes,
                    "dispute_resolved_by": uid,
                    "dispute_resolved_at": now,
                    "refunded_at": now,
                    "updated_at": now,
                }
            },
        )
        if updated is None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Order already finalized concurrently.")

        await append_audit_event(
            event_type="OFFICER_DISPUTE_REFUND_APPROVED",
            entity_type="order",
            entity_id=order_id,
            actor_user_id=uid,
            metadata={
                "district_id": district_id,
                "refund_ref": refund_ref,
                "refund_amount_paise": money["grand_paise"],
                "notes": payload.resolution_notes,
            },
        )
        return {
            "order_id": order_id,
            "action": "approve_refund",
            "escrow_status": "refunded",
            "refund_ref": refund_ref,
            "refund_amount_inr": _to_inr(money["grand_dec"]),
            "resolved_at": now.isoformat(),
        }

    # action == "release_to_artisan": STRICTLY allowed ONLY for delivered orders under return_requested
    # Never allow releasing a cancelled (undelivered) order to an artisan!
    if str(order.get("status") or "") != "return_requested":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cancelled (undelivered) orders cannot be released to an artisan — approve buyer refund instead.",
        )

    await _claim_idempotency_key(idempotency_key, uid, scope=f"officer_dispute:{order_id}")

    # Restore payment_status cleanly if it was temporarily marked refund_pending / test_refund_pending
    cur_pay = _canonical_payment_status(order)
    restored_pay = cur_pay
    if cur_pay == "refund_pending":
        restored_pay = "paid"
    elif cur_pay == "test_refund_pending":
        restored_pay = "simulated_test_paid"

    updated = await db["orders"].find_one_and_update(
        {
            "_id": order_id,
            "district_id": district_id,
            "status": "return_requested",
            "settlement_status": {"$nin": ["settled", "refunded"]},
        },
        {
            "$set": {
                "status": "delivered",
                "payment_status": restored_pay,
                "escrow_status": "eligible_for_payout",
                "dispute_resolution_notes": payload.resolution_notes,
                "dispute_resolved_by": uid,
                "dispute_resolved_at": now,
                "updated_at": now,
            }
        },
    )
    if updated is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Order already finalized concurrently.")

    await append_audit_event(
        event_type="OFFICER_DISPUTE_RELEASED_TO_ARTISAN",
        entity_type="order",
        entity_id=order_id,
        actor_user_id=uid,
        metadata={"district_id": district_id, "notes": payload.resolution_notes},
    )
    return {
        "order_id": order_id,
        "action": "release_to_artisan",
        "escrow_status": "eligible_for_payout",
        "resolved_at": now.isoformat(),
    }


# ==================== 3. OFFICER <-> SELLER SUPPORT TICKETS & SARKARI NOTICES ====================


@router.get("/api/support/tickets")
async def list_support_tickets(
    response: Response,
    scope: str = Query(default="all", pattern="^(all|mine)$"),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan", "verifier")),
) -> List[Dict[str, Any]]:
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    role = str(user.get("role"))
    check_rate_limit(f"support_tkt_list:{uid}", max_requests=60, window_seconds=60)
    db = get_db()

    if role in ("artisan", "buyer"):
        query: Dict[str, Any] = {"$or": [{"requester_user_id": uid}, {"artisan_user_id": uid}]}
    else:
        query = {"district_id": _require_officer_district(user)}
        if scope == "mine":
            query["assigned_officer_id"] = uid

    docs = await db["support_tickets"].find(query).sort("created_at", DESCENDING).limit(50).to_list(length=50)
    return [
        {
            "ticket_id": str(d["_id"]),
            "district_id": str(d.get("district_id") or ""),
            "requester_role": str(d.get("requester_role") or "artisan"),
            "requester_name": str(d.get("requester_name") or d.get("artisan_name") or "UP User"),
            "artisan_name": str(d.get("artisan_name") or d.get("requester_name") or "UP Artisan"),
            "assigned_officer_id": d.get("assigned_officer_id"),
            "assigned_officer_name": d.get("assigned_officer_name"),
            "sla_due_at": d["sla_due_at"].isoformat() if isinstance(d.get("sla_due_at"), datetime) else None,
            "category": str(d.get("category") or "general"),
            "subject": str(d.get("subject") or ""),
            "message": str(d.get("message") or ""),
            "status": str(d.get("status") or "open"),
            "replies": list(d.get("replies") or []),
            "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else None,
        }
        for d in docs
    ]


@router.post("/api/support/tickets", status_code=status.HTTP_201_CREATED)
async def create_support_ticket(
    payload: SupportTicketCreateRequest,
    response: Response,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan")),
) -> Dict[str, Any]:
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    role = str(user.get("role"))
    check_rate_limit(f"support_tkt_create:{uid}", max_requests=10, window_seconds=300)
    db = get_db()

    if role == "artisan":
        artisan = await _resolve_artisan(user)
        district_id = _require_artisan_district(artisan, user)
        artisan_id_str = str(artisan["_id"])
        requester_name = str(artisan.get("display_name") or user.get("full_name") or "UP Artisan")
    else:
        latest_order = await db["orders"].find_one({"buyer_user_id": uid}, sort=[("created_at", DESCENDING)])
        district_id = str(
            (latest_order.get("district_id") if latest_order else None)
            or user.get("district_id")
            or "UP-KNP"
        ).strip().upper()
        artisan_id_str = ""
        requester_name = str(user.get("full_name") or "ODOP Customer")

    open_count = await db["support_tickets"].count_documents(
        {"$or": [{"requester_user_id": uid}, {"artisan_user_id": uid}], "status": "open"}
    )
    if open_count >= _MAX_OPEN_TICKETS_PER_ARTISAN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum open support tickets limit reached. Wait for officer resolution.",
        )

    await _claim_idempotency_key(idempotency_key, uid, scope="support_ticket_create")

    assigned = await pick_least_loaded_officer(db, district_id)
    now = datetime.now(timezone.utc)
    sla_due = now + timedelta(hours=24)
    ticket_id = f"tkt_{uuid.uuid4().hex[:14]}"
    doc = {
        "_id": ticket_id,
        "requester_role": role,
        "requester_user_id": uid,
        "requester_name": requester_name,
        "artisan_user_id": uid if role == "artisan" else "",
        "artisan_id": artisan_id_str,
        "artisan_name": requester_name,
        "district_id": district_id,
        "assigned_officer_id": assigned["officer_id"],
        "assigned_officer_name": assigned["officer_name"],
        "sla_due_at": sla_due,
        "category": payload.category,
        "subject": payload.subject,
        "message": payload.message,
        "status": "open",
        "replies": [],
        "created_at": now,
        "updated_at": now,
    }
    await db["support_tickets"].insert_one(doc)
    await append_audit_event(
        event_type="SUPPORT_TICKET_CREATED",
        entity_type="support_ticket",
        entity_id=ticket_id,
        actor_user_id=uid,
        metadata={
            "district_id": district_id,
            "requester_role": role,
            "assigned_officer_id": assigned["officer_id"],
            "category": payload.category,
        },
    )
    return {
        "ticket_id": ticket_id,
        "district_id": district_id,
        "requester_role": role,
        "assigned_officer_name": assigned["officer_name"],
        "sla_due_at": sla_due.isoformat(),
        "status": "open",
        "created_at": now.isoformat(),
    }


@router.post("/api/support/tickets/{ticket_id}/reply")
async def reply_support_ticket(
    payload: SupportTicketReplyRequest,
    response: Response,
    ticket_id: str = Path(..., pattern=_TICKET_ID_RE),
    user: Dict[str, Any] = Depends(require_roles("buyer", "artisan", "verifier")),
) -> Dict[str, Any]:
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    role = str(user.get("role"))
    check_rate_limit(f"support_tkt_reply:{uid}", max_requests=25, window_seconds=60)
    db = get_db()

    if role in ("artisan", "buyer"):
        flt: Dict[str, Any] = {
            "_id": ticket_id,
            "$or": [{"requester_user_id": uid}, {"artisan_user_id": uid}],
            "status": "open",
        }
    else:
        flt = {"_id": ticket_id, "district_id": _require_officer_district(user), "status": "open"}

    now = datetime.now(timezone.utc)
    default_sender = "District Officer" if role == "verifier" else ("Customer" if role == "buyer" else "Artisan")
    reply_entry = {
        "sender_role": role,
        "sender_name": str(user.get("full_name") or default_sender)[:80],
        "message": payload.message,
        "created_at": now.isoformat(),
    }
    set_fields: Dict[str, Any] = {"updated_at": now}
    if role == "verifier" and payload.mark_resolved:
        set_fields["status"] = "resolved"

    updated = await db["support_tickets"].find_one_and_update(
        flt,
        {"$push": {"replies": {"$each": [reply_entry], "$slice": -50}}, "$set": set_fields},
    )
    if updated is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Open support ticket not found (or already resolved).",
        )

    if role == "verifier" and payload.mark_resolved:
        await append_audit_event(
            event_type="SUPPORT_TICKET_RESOLVED",
            entity_type="support_ticket",
            entity_id=ticket_id,
            actor_user_id=uid,
            metadata={"district_id": str(updated.get("district_id") or "")},
        )

    return {"ticket_id": ticket_id, "status": set_fields.get("status", updated.get("status", "open")), "reply": reply_entry}


@router.get("/api/support/notices")
async def list_district_notices(
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("artisan", "verifier")),
) -> List[Dict[str, Any]]:
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    role = str(user.get("role"))
    check_rate_limit(f"notices_read:{uid}", max_requests=60, window_seconds=60)
    db = get_db()

    if role == "verifier":
        district_id = _require_officer_district(user)
    else:
        artisan = await _resolve_artisan(user)
        district_id = _require_artisan_district(artisan, user)

    docs = (
        await db["district_notices"]
        .find({"district_id": district_id})
        .sort("created_at", DESCENDING)
        .limit(20)
        .to_list(length=20)
    )
    return [
        {
            "notice_id": str(d["_id"]),
            "district_id": str(d.get("district_id") or district_id),
            "title": str(d.get("title") or ""),
            "body": str(d.get("body") or ""),
            "priority": str(d.get("priority") or "normal"),
            "issued_by": str(d.get("issued_by") or "UP DIC Officer"),
            "created_at": d["created_at"].isoformat() if isinstance(d.get("created_at"), datetime) else None,
        }
        for d in docs
    ]


@router.post("/api/support/notices", status_code=status.HTTP_201_CREATED)
async def create_district_notice(
    payload: DistrictNoticeCreateRequest,
    response: Response,
    idempotency_key: Optional[str] = Header(default=None, alias="Idempotency-Key"),
    user: Dict[str, Any] = Depends(require_roles("verifier")),
) -> Dict[str, Any]:
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"notices_create:{uid}", max_requests=10, window_seconds=300)
    district_id = _require_officer_district(user)
    await _claim_idempotency_key(idempotency_key, uid, scope=f"district_notice:{district_id}")
    db = get_db()

    now = datetime.now(timezone.utc)
    notice_id = f"ntc_{uuid.uuid4().hex[:14]}"
    doc = {
        "_id": notice_id,
        "district_id": district_id,
        "title": payload.title,
        "body": payload.body,
        "priority": payload.priority,
        "issued_by": str(user.get("full_name") or "UP DIC Officer")[:80],
        "officer_user_id": uid,
        "created_at": now,
    }
    await db["district_notices"].insert_one(doc)
    await append_audit_event(
        event_type="OFFICER_DISTRICT_NOTICE_PUBLISHED",
        entity_type="district_notice",
        entity_id=notice_id,
        actor_user_id=uid,
        metadata={"district_id": district_id, "priority": payload.priority},
    )
    return {
        "notice_id": notice_id,
        "district_id": district_id,
        "title": payload.title,
        "priority": payload.priority,
        "created_at": now.isoformat(),
    }
