"""Red-Team Hardened Payment Intent (COD + Google Pay / UPI + Razorpay Test/Live) & GST Tax Invoice API.

11+ Layer Zero-Trust Security Architecture (Red-Team Audited):
1. Zero clash with existing commerce.py (extra="forbid"): dedicated /api/customer/payments/* & /invoice routes.
2. Server-only Decimal -> integer amount_paise math (zero float rounding drift, zero client price trust).
3. Client can NEVER inject payment_status (Pydantic extra="forbid"); honest status labels:
   - cod -> "pending_on_delivery"
   - gpay_upi_test / upi_test / razorpay_test -> "simulated_test_paid" (test mode)
   - real Razorpay HMAC match (ONLY when server-bound razorpay_order_id + RAZORPAY_KEY_SECRET match & payment_ref is unique) -> "paid"
4. Domain-separated HMAC-SHA256 signing key derived from JWT_SECRET (zero hardcoded secret).
5. Optional RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET (default "") so Render never crashes without live keys.
6. Bound single-use HMAC intent with BSON-safe integer epoch expiry (zero MongoDB microsecond truncation mismatch).
7. Atomic race guard: orders locked BEFORE/WITH intent insert; cancelled/returned orders can NEVER be paid; already-paid orders cannot be re-paid.
8. MongoDB Atlas M0 DoS defense: 24h TTL auto-delete index + per-user rate limit + max 3 active intents/order + unique payment_ref anti-replay index.
9. Anti-IDOR ownership check (buyer_user_id / assigned artisan / verifier) with 404 masking.
10. Zero Aadhaar/raw-PII leak on GST Tax Invoice (UPI VPA masked for non-buyer roles) + Cache-Control: no-store.
11. Server-signed 16-char Invoice Integrity Hash binding order_status + grand_total_paise + payment_status + packing_seal_code.
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import hashlib
import hmac
import os
import re
import secrets
from typing import Any, Dict, Literal, Optional
from urllib.parse import quote
import uuid

from fastapi import APIRouter, Depends, HTTPException, Path, Response, status
from pydantic import BaseModel, ConfigDict, Field, field_validator
from pymongo.errors import DuplicateKeyError

from config import get_settings
from core.audit import append_audit_event
from core.security import check_rate_limit, get_current_user, require_roles
from db.mongo import get_db

router = APIRouter(prefix="/api/customer", tags=["Customer Payments & GST Invoice"])

_ORDER_ID_RE = r"^[A-Za-z0-9_-]{6,64}$"
_INTENT_ID_RE = r"^payint_[a-f0-9]{16,32}$"
_HEX_SIG_RE = r"^[a-f0-9]{64}$"
_UPI_VPA_RE = re.compile(r"^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9]{2,32}$")
_GST_RATE = Decimal("0.05")  # 5% Indian GST slab for GI Handloom & Handicrafts
_INTENT_TTL_MINUTES = 10
_MAX_ACTIVE_INTENTS_PER_ORDER = 3

PaymentMode = Literal["cod", "gpay_upi_test", "upi_test", "razorpay_test"]


def _set_no_cache_headers(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, private"
    response.headers["Pragma"] = "no-cache"
    response.headers["X-Content-Type-Options"] = "nosniff"


def _derive_domain_key(purpose: bytes) -> bytes:
    """Derives a domain-separated 32-byte HMAC key from dedicated PAYMENT_HMAC_KEY (falls back to JWT_SECRET)."""
    settings = get_settings()
    raw = str(getattr(settings, "PAYMENT_HMAC_KEY", "") or "").strip() or settings.JWT_SECRET
    return hmac.new(raw.encode("utf-8"), purpose, hashlib.sha256).digest()


def _safe_decimal(val: Any, default: str = "0") -> Decimal:
    try:
        d = Decimal(str(val))
        if not d.is_finite() or d < Decimal("0"):
            return Decimal(default)
        return d
    except (InvalidOperation, ValueError, TypeError):
        return Decimal(default)


def _mask_upi_vpa(vpa: Optional[str]) -> Optional[str]:
    """Masks buyer UPI handle for non-buyer roles (e.g. va***@okaxis)."""
    if not vpa or "@" not in vpa:
        return None
    user_part, bank_part = vpa.split("@", 1)
    prefix = user_part[:2] if len(user_part) >= 2 else user_part[:1]
    return f"{prefix}***@{bank_part}"


def _compute_order_tax_paise(order: Dict[str, Any]) -> Dict[str, Any]:
    """Computes exact integer paise totals via Decimal (zero float rounding drift)."""
    qty = max(1, int(order.get("quantity") or 1))
    unit_dec = _safe_decimal(order.get("unit_price_inr"), "0")
    raw_total_dec = _safe_decimal(order.get("total_amount_inr"), "0")
    subtotal_dec = (unit_dec * Decimal(qty)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    if subtotal_dec <= Decimal("0") and raw_total_dec > Decimal("0"):
        subtotal_dec = raw_total_dec.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    gst_dec = (subtotal_dec * _GST_RATE).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    half_gst_dec = (gst_dec / Decimal("2")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    other_half_gst_dec = (gst_dec - half_gst_dec).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    grand_total_dec = (subtotal_dec + gst_dec).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    subtotal_paise = int((subtotal_dec * Decimal("100")).to_integral_value(rounding=ROUND_HALF_UP))
    gst_paise = int((gst_dec * Decimal("100")).to_integral_value(rounding=ROUND_HALF_UP))
    grand_total_paise = subtotal_paise + gst_paise

    return {
        "subtotal_inr": float(subtotal_dec),
        "gst_rate_pct": 5.0,
        "gst_inr": float(gst_dec),
        "cgst_inr": float(half_gst_dec),
        "sgst_inr": float(other_half_gst_dec),
        "grand_total_inr": float(grand_total_dec),
        "subtotal_paise": subtotal_paise,
        "gst_paise": gst_paise,
        "grand_total_paise": grand_total_paise,
    }


def _sign_payment_intent(
    intent_id: str,
    order_id: str,
    buyer_user_id: str,
    amount_paise: int,
    payment_mode: str,
    nonce: str,
    expires_epoch: int,
) -> str:
    """Signs intent using BSON-safe integer epoch seconds (immune to MongoDB microsecond truncation)."""
    key = _derive_domain_key(b"odop-bharat-payment-intent-hmac-v1")
    canonical = f"{intent_id}|{order_id}|{buyer_user_id}|{amount_paise}|{payment_mode}|{nonce}|{expires_epoch}"
    return hmac.new(key, canonical.encode("utf-8"), hashlib.sha256).hexdigest()


def _sign_invoice_integrity(
    invoice_number: str,
    order_id: str,
    order_status: str,
    grand_total_paise: int,
    payment_status: str,
    packing_seal_code: str,
) -> str:
    key = _derive_domain_key(b"odop-bharat-gst-invoice-integrity-v1")
    canonical = f"{invoice_number}|{order_id}|{order_status}|{grand_total_paise}|{payment_status}|{packing_seal_code}"
    return hmac.new(key, canonical.encode("utf-8"), hashlib.sha256).hexdigest()[:16].upper()


class PaymentIntentCreateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    order_id: str = Field(..., pattern=_ORDER_ID_RE)
    payment_mode: PaymentMode
    upi_vpa: Optional[str] = Field(default=None, max_length=100)

    @field_validator("upi_vpa")
    @classmethod
    def validate_upi_vpa(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        if not _UPI_VPA_RE.match(v):
            raise ValueError("Invalid UPI ID format (example: name@okaxis or name@oksbi).")
        return v.lower()


class PaymentConfirmRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    intent_id: str = Field(..., pattern=_INTENT_ID_RE)
    order_id: str = Field(..., pattern=_ORDER_ID_RE)
    signature: str = Field(..., pattern=_HEX_SIG_RE)
    upi_vpa: Optional[str] = Field(default=None, max_length=100)
    # Optional real Razorpay verification fields (ONLY accepted when server-bound razorpay_order_id exists on intent)
    razorpay_order_id: Optional[str] = Field(default=None, max_length=64, pattern=r"^order_[A-Za-z0-9]{8,40}$")
    razorpay_payment_id: Optional[str] = Field(default=None, max_length=64, pattern=r"^pay_[A-Za-z0-9]{8,40}$")
    razorpay_signature: Optional[str] = Field(default=None, pattern=_HEX_SIG_RE)

    @field_validator("upi_vpa")
    @classmethod
    def validate_upi_vpa(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v == "":
            return None
        if not _UPI_VPA_RE.match(v):
            raise ValueError("Invalid UPI ID format.")
        return v.lower()


@router.post("/payments/intent")
async def create_payment_intent(
    payload: PaymentIntentCreateRequest,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Issues a server-signed, single-use payment intent (or locks COD) with zero client price trust."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"pay_intent:{uid}", max_requests=10, window_seconds=60)

    db = get_db()
    order = await db["orders"].find_one({"_id": payload.order_id, "buyer_user_id": uid})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")

    order_status = str(order.get("status", ""))
    cur_pay_status = str(order.get("payment_status", ""))
    if order_status != "confirmed_pending_dispatch":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payment can only be initiated for active orders awaiting dispatch.",
        )
    if cur_pay_status in ("paid", "simulated_test_paid"):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This order has already been paid.",
        )

    money = _compute_order_tax_paise(order)
    if money["grand_total_paise"] <= 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid order amount.")

    now = datetime.now(timezone.utc).replace(microsecond=0)

    # Cash on Delivery (COD): atomically mark pending_on_delivery with zero fake "paid" status
    if payload.payment_mode == "cod":
        updated = await db["orders"].find_one_and_update(
            {
                "_id": payload.order_id,
                "buyer_user_id": uid,
                "status": "confirmed_pending_dispatch",
                "payment_status": {"$nin": ["paid", "simulated_test_paid"]},
            },
            {
                "$set": {
                    "payment_mode": "cod",
                    "payment_status": "pending_on_delivery",
                    "gst_amount_inr": money["gst_inr"],
                    "grand_total_inr": money["grand_total_inr"],
                    "grand_total_paise": money["grand_total_paise"],
                    "updated_at": now,
                }
            },
        )
        if updated is None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Order state changed; retry.")

        # Invalidate any stale unused online intents so they can NEVER overwrite this COD order
        await db["payment_intents"].update_many(
            {"order_id": payload.order_id, "buyer_user_id": uid, "used": False},
            {"$set": {"used": True, "used_at": now, "invalidated_reason": "switched_to_cod"}},
        )

        await append_audit_event(
            event_type="ORDER_PAYMENT_MODE_COD",
            entity_type="order",
            entity_id=payload.order_id,
            actor_user_id=uid,
            metadata={"payment_mode": "cod", "grand_total_paise": money["grand_total_paise"]},
        )
        return {
            "order_id": payload.order_id,
            "payment_mode": "cod",
            "payment_status": "pending_on_delivery",
            "requires_confirmation": False,
            **money,
        }

    # Fail-closed sandbox gate: block *_test payment intents when ALLOW_SANDBOX_PAYMENTS is disabled (or live Razorpay is active)
    if payload.payment_mode in ("gpay_upi_test", "upi_test", "razorpay_test") and not get_settings().sandbox_payments_enabled:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sandbox test payment modes are disabled in live production mode.",
        )

    # Online Payment (Google Pay / UPI Test / Razorpay Test): Atlas M0 DoS cap (<= 3 active intents/order)
    active_count = await db["payment_intents"].count_documents(
        {
            "order_id": payload.order_id,
            "buyer_user_id": uid,
            "used": False,
            "expires_at": {"$gt": now},
        }
    )
    if active_count >= _MAX_ACTIVE_INTENTS_PER_ORDER:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many active unpaid payment intents for this order. Complete or wait 10 minutes.",
        )

    # Atomically lock order into pending_payment BEFORE inserting intent (blocks orphan intent if cancelled concurrently)
    locked_order = await db["orders"].find_one_and_update(
        {
            "_id": payload.order_id,
            "buyer_user_id": uid,
            "status": "confirmed_pending_dispatch",
            "payment_status": {"$nin": ["paid", "simulated_test_paid"]},
        },
        {
            "$set": {
                "payment_mode": payload.payment_mode,
                "payment_status": "pending_payment",
                "gst_amount_inr": money["gst_inr"],
                "grand_total_inr": money["grand_total_inr"],
                "grand_total_paise": money["grand_total_paise"],
                "updated_at": now,
            }
        },
    )
    if locked_order is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order was cancelled or already paid concurrently.",
        )

    intent_id = f"payint_{uuid.uuid4().hex[:20]}"
    nonce = secrets.token_hex(16)
    expires_at = (now + timedelta(minutes=_INTENT_TTL_MINUTES)).replace(microsecond=0)
    expires_epoch = int(expires_at.timestamp())
    ttl_delete_at = now + timedelta(hours=24)
    expires_iso = expires_at.isoformat()

    server_sig = _sign_payment_intent(
        intent_id=intent_id,
        order_id=payload.order_id,
        buyer_user_id=uid,
        amount_paise=money["grand_total_paise"],
        payment_mode=payload.payment_mode,
        nonce=nonce,
        expires_epoch=expires_epoch,
    )

    intent_doc = {
        "_id": intent_id,
        "order_id": payload.order_id,
        "buyer_user_id": uid,
        "payment_mode": payload.payment_mode,
        "upi_vpa": payload.upi_vpa,
        "amount_paise": money["grand_total_paise"],
        "subtotal_paise": money["subtotal_paise"],
        "gst_paise": money["gst_paise"],
        "nonce": nonce,
        "expires_epoch": expires_epoch,
        "razorpay_order_id": None,  # Populated only when created server-side via Razorpay Orders API
        "used": False,
        "created_at": now,
        "expires_at": expires_at,
        "ttl_delete_at": ttl_delete_at,
    }
    # Invalidate any prior unused intents on mode switch so stale intents can never be confirmed
    await db["payment_intents"].update_many(
        {"order_id": payload.order_id, "buyer_user_id": uid, "used": False},
        {"$set": {"used": True, "used_at": now, "invalidated_reason": "superseded_by_new_intent"}},
    )
    await db["payment_intents"].insert_one(intent_doc)

    # Safe Google Pay / UPI deep link preview (Sandbox/Test merchant VPA)
    upi_deep_link = (
        f"upi://pay?pa=odopbharat.test@okaxis"
        f"&pn={quote('ODOP Bharat Heritage Test')}"
        f"&am={money['grand_total_inr']:.2f}"
        f"&cu=INR"
        f"&tr={quote(payload.order_id)}"
        f"&tn={quote('ODOP Test Payment')}"
    )
    razorpay_key_id = os.getenv("RAZORPAY_KEY_ID", "").strip()

    return {
        "intent_id": intent_id,
        "order_id": payload.order_id,
        "payment_mode": payload.payment_mode,
        "payment_status": "pending_payment",
        "requires_confirmation": True,
        "signature": server_sig,
        "expires_at": expires_iso,
        "upi_deep_link": upi_deep_link,
        "razorpay_key_id": razorpay_key_id or None,
        "is_live_gateway": bool(razorpay_key_id and os.getenv("RAZORPAY_KEY_SECRET", "").strip()),
        **money,
    }


@router.post("/payments/confirm")
async def confirm_payment_intent(
    payload: PaymentConfirmRequest,
    response: Response,
    user: Dict[str, Any] = Depends(require_roles("buyer")),
) -> Dict[str, Any]:
    """Verifies single-use HMAC intent atomically and prevents cancelled-order / replay races."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    check_rate_limit(f"pay_confirm:{uid}", max_requests=15, window_seconds=60)

    db = get_db()
    now = datetime.now(timezone.utc).replace(microsecond=0)

    # 1. Fetch intent to validate HMAC signature BEFORE consuming
    intent = await db["payment_intents"].find_one(
        {"_id": payload.intent_id, "order_id": payload.order_id, "buyer_user_id": uid}
    )
    if intent is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment intent not found.")
    if intent.get("used"):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment intent already consumed.")

    exp = intent.get("expires_at")
    if isinstance(exp, datetime) and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if not isinstance(exp, datetime) or exp <= now:
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="Payment intent expired. Create a new one.")

    expires_epoch = int(intent.get("expires_epoch") or int(exp.timestamp()))
    expected_sig = _sign_payment_intent(
        intent_id=str(intent["_id"]),
        order_id=str(intent["order_id"]),
        buyer_user_id=uid,
        amount_paise=int(intent["amount_paise"]),
        payment_mode=str(intent["payment_mode"]),
        nonce=str(intent["nonce"]),
        expires_epoch=expires_epoch,
    )
    if not hmac.compare_digest(expected_sig, payload.signature):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid payment signature.")

    # Optional live Razorpay HMAC verification ONLY if intent has a server-bound razorpay_order_id (prevents cross-order swap/replay)
    razorpay_secret = os.getenv("RAZORPAY_KEY_SECRET", "").strip()
    if not get_settings().sandbox_payments_enabled and not (payload.razorpay_order_id and payload.razorpay_payment_id and payload.razorpay_signature):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sandbox test payment confirmation is disabled in live production mode.",
        )
    final_status = "simulated_test_paid"
    payment_ref = f"TEST_{str(intent['payment_mode']).upper()}_{uuid.uuid4().hex[:10].upper()}"

    if payload.razorpay_order_id or payload.razorpay_payment_id or payload.razorpay_signature:
        bound_rzp_order_id = str(intent.get("razorpay_order_id") or "")
        if (
            not razorpay_secret
            or not bound_rzp_order_id
            or not payload.razorpay_order_id
            or not payload.razorpay_payment_id
            or not payload.razorpay_signature
            or not hmac.compare_digest(bound_rzp_order_id, payload.razorpay_order_id)
        ):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Live Razorpay verification is not bound to this payment intent.",
            )
        rzp_expected = hmac.new(
            razorpay_secret.encode("utf-8"),
            f"{bound_rzp_order_id}|{payload.razorpay_payment_id}".encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        if not hmac.compare_digest(rzp_expected, payload.razorpay_signature):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Razorpay signature verification failed.")
        final_status = "paid"
        payment_ref = payload.razorpay_payment_id

    # 2. Verify order is NOT cancelled/paid BEFORE consuming intent
    order = await db["orders"].find_one({"_id": payload.order_id, "buyer_user_id": uid})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found.")
    if str(order.get("status", "")) != "confirmed_pending_dispatch":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Only active orders awaiting dispatch can be confirmed for payment.",
        )
    if str(order.get("payment_status", "")) != "pending_payment":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order is no longer awaiting online payment (already paid or switched to COD).",
        )

    # Re-verify exact integer paise match against order (anti-tamper double check)
    live_money = _compute_order_tax_paise(order)
    if live_money["grand_total_paise"] != int(intent["amount_paise"]):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order amount mismatch detected. Please initiate a fresh payment.",
        )

    # 3. Atomically consume intent (single-use anti-replay lock + unique payment_ref enforcement)
    try:
        consumed = await db["payment_intents"].find_one_and_update(
            {
                "_id": payload.intent_id,
                "order_id": payload.order_id,
                "buyer_user_id": uid,
                "used": False,
                "expires_at": {"$gt": now},
            },
            {"$set": {"used": True, "used_at": now, "payment_ref": payment_ref}},
        )
    except DuplicateKeyError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate payment reference detected.",
        )
    if consumed is None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Payment intent already used or expired.")

    # 4. Atomically update order ONLY if still active & unpaid (blocks Paid vs Cancelled race)
    is_upi_mode = str(intent["payment_mode"]) in ("gpay_upi_test", "upi_test")
    order_updated = await db["orders"].find_one_and_update(
        {
            "_id": payload.order_id,
            "buyer_user_id": uid,
            "status": "confirmed_pending_dispatch",
            "payment_status": "pending_payment",
            "payment_mode": str(intent["payment_mode"]),
        },
        {
            "$set": {
                "payment_mode": str(intent["payment_mode"]),
                "payment_status": final_status,
                "payment_ref": payment_ref,
                "upi_vpa": (payload.upi_vpa or intent.get("upi_vpa")) if is_upi_mode else None,
                "paid_amount_paise": int(intent["amount_paise"]),
                "grand_total_inr": live_money["grand_total_inr"],
                "gst_amount_inr": live_money["gst_inr"],
                "payment_verified_at": now,
                "updated_at": now,
            }
        },
    )
    if order_updated is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Order was cancelled or already paid concurrently.",
        )

    await append_audit_event(
        event_type="ORDER_PAYMENT_VERIFIED",
        entity_type="order",
        entity_id=payload.order_id,
        actor_user_id=uid,
        metadata={
            "intent_id": payload.intent_id,
            "payment_mode": str(intent["payment_mode"]),
            "payment_status": final_status,
            "amount_paise": int(intent["amount_paise"]),
            "payment_ref": payment_ref,
        },
    )

    return {
        "order_id": payload.order_id,
        "payment_mode": str(intent["payment_mode"]),
        "payment_status": final_status,
        "payment_ref": payment_ref,
        "grand_total_inr": live_money["grand_total_inr"],
        "verified_at": now.isoformat(),
    }


@router.get("/orders/{order_id}/invoice")
async def get_gst_tax_invoice(
    response: Response,
    order_id: str = Path(..., pattern=_ORDER_ID_RE),
    user: Dict[str, Any] = Depends(get_current_user),
) -> Dict[str, Any]:
    """Returns tamper-evident, PII-minimized GST Tax Invoice JSON (zero Aadhaar leak, Cache-Control: no-store)."""
    _set_no_cache_headers(response)
    uid = str(user["_id"])
    role = str(user.get("role", ""))
    check_rate_limit(f"invoice_read:{uid}", max_requests=30, window_seconds=60)

    db = get_db()
    order = await db["orders"].find_one({"_id": order_id})
    if order is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")

    # Strict Anti-IDOR ownership check (404 masking on unauthorized)
    is_buyer_owner = str(order.get("buyer_user_id", "")) == uid
    is_verifier = (
        role == "verifier"
        and bool(user.get("district_id"))
        and str(user.get("district_id")) == str(order.get("district_id") or "")
    )
    is_assigned_artisan = False
    if role == "artisan":
        art = await db["artisans"].find_one({"user_id": uid}, {"_id": 1})
        if art and str(art["_id"]) == str(order.get("artisan_id", "")):
            is_assigned_artisan = True

    if not (is_buyer_owner or is_assigned_artisan or is_verifier):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invoice not found.")

    product = await db["products"].find_one(
        {"_id": order.get("product_id")},
        {"gi_tag_name": 1, "craft_category": 1},
    ) or {}

    money = _compute_order_tax_paise(order)
    created_at = order.get("created_at")
    year_str = str(created_at.year) if isinstance(created_at, datetime) else str(datetime.now(timezone.utc).year)
    tail = re.sub(r"[^A-Za-z0-9]", "", order_id)[-8:].upper()
    invoice_number = f"INV-ODOP-{year_str}-{tail}"

    order_status = str(order.get("status") or "confirmed_pending_dispatch")
    seal_code = str(order.get("packing_seal_code") or order.get("packing_seal_hmac") or "")
    pay_mode = str(order.get("payment_mode") or "cod")
    pay_status = str(order.get("payment_status") or "pending_on_delivery")
    ship_country = str(order.get("shipping_country") or "India")
    is_india = ship_country.strip().lower() == "india"

    integrity_hash = _sign_invoice_integrity(
        invoice_number=invoice_number,
        order_id=order_id,
        order_status=order_status,
        grand_total_paise=money["grand_total_paise"],
        payment_status=pay_status,
        packing_seal_code=seal_code,
    )

    raw_vpa = order.get("upi_vpa")
    safe_vpa = raw_vpa if is_buyer_owner else _mask_upi_vpa(raw_vpa)

    return {
        "invoice_number": invoice_number,
        "order_id": order_id,
        "issued_at": created_at.isoformat() if isinstance(created_at, datetime) else datetime.now(timezone.utc).isoformat(),
        "seller": {
            "artisan_name": str(order.get("artisan_name") or "UP ODOP Artisan"),
            "district_id": str(order.get("district_id") or ""),
            "state": "Uttar Pradesh, India",
            "hsn_code": "5007 / 4203 / 7418 (ODOP GI Handicrafts)",
        },
        "buyer": {
            "name": str(order.get("buyer_name") or "Verified Buyer"),
            "shipping_city": str(order.get("shipping_city") or ""),
            "shipping_country": ship_country,
            "kyc_verified": bool(order.get("buyer_kyc_verified", False)),
            # Zero Aadhaar / zero phone / zero raw PII leaked on invoice
        },
        "line_item": {
            "product_id": str(order.get("product_id") or ""),
            "title": str(order.get("product_title") or "ODOP Heritage Craft"),
            "craft_category": str(product.get("craft_category") or "ODOP Craft"),
            "gi_tag_name": str(product.get("gi_tag_name") or "UP ODOP Verified"),
            "quantity": int(order.get("quantity") or 1),
            "unit_price_inr": float(_safe_decimal(order.get("unit_price_inr"), "0")),
            "taxable_subtotal_inr": money["subtotal_inr"],
        },
        "tax_summary": {
            "gst_rate_pct": money["gst_rate_pct"],
            "tax_type": "CGST + SGST (Intra-State / Domestic)" if is_india else "IGST / Zero-Rated Export",
            "cgst_inr": money["cgst_inr"] if is_india else 0.0,
            "sgst_inr": money["sgst_inr"] if is_india else 0.0,
            "igst_inr": 0.0 if is_india else money["gst_inr"],
            "total_gst_inr": money["gst_inr"],
            "grand_total_inr": money["grand_total_inr"],
            "grand_total_paise": money["grand_total_paise"],
        },
        "payment": {
            "payment_mode": pay_mode,
            "payment_status": pay_status,
            "payment_ref": order.get("payment_ref"),
            "upi_vpa": safe_vpa,
        },
        "authenticity": {
            "order_status": order_status,
            "packing_seal_verified": bool(seal_code),
            "packing_seal_code": seal_code or None,
            "invoice_integrity_hash": integrity_hash,
        },
    }
