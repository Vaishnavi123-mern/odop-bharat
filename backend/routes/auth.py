from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status
from motor.motor_asyncio import AsyncIOMotorClientSession
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from config import get_settings
import hmac
from core.device_guard import (
    enforce_device_not_blocked,
    extract_ip_hash,
    record_device_registration_attempt,
)
from core.email_guard import (
    deliver_otp_email,
    generate_otp_code,
    hash_otp,
    mask_email,
    validate_real_email,
    verify_otp_hash,
)
from core.security import (
    check_login_rate_limit,
    check_rate_limit,
    check_register_rate_limit,
    create_access_token,
    dummy_verify_password,
    get_client_ip,
    get_current_user,
    hash_password,
    normalize_email,
    revoke_token,
    verify_password,
)
from db.mongo import get_db, run_in_transaction
from schemas.auth import (
    AuthResponse,
    LoginRequest,
    OtpChallengeResponse,
    RegisterRequest,
    ResendOtpRequest,
    UserPublic,
    VerifyOtpRequest,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

_RESEND_COOLDOWN_SECONDS = 30
_MAX_RESENDS_PER_CHALLENGE = 3


def _to_public_user(doc: Dict[str, Any]) -> UserPublic:
    return UserPublic(
        id=str(doc["_id"]),
        full_name=doc["full_name"],
        email=doc["email"],
        phone=doc.get("phone"),
        role=doc["role"],
        district_id=doc.get("district_id"),
        created_at=doc["created_at"],
    )


async def _issue_otp_challenge(
    *,
    purpose: str,
    email_raw: str,
    email_norm: str,
    full_name: str,
    device_hash: str,
    user_id: Optional[str] = None,
    pending_user_doc: Optional[Dict[str, Any]] = None,
) -> OtpChallengeResponse:
    settings = get_settings()
    db = get_db()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(seconds=settings.OTP_EXPIRE_SECONDS)
    challenge_id = f"otp_{uuid4().hex[:24]}"
    otp_code = generate_otp_code()
    otp_hash = hash_otp(challenge_id, otp_code)

    delivery_mode, message = await deliver_otp_email(
        to_email=email_raw.strip(),
        otp_code=otp_code,
        purpose=purpose,
        full_name=full_name,
    )

    challenge_doc: Dict[str, Any] = {
        "challenge_id": challenge_id,
        "purpose": purpose,
        "email": email_raw.strip(),
        "email_normalized": email_norm,
        "full_name": full_name,
        "device_hash": device_hash,
        "otp_hash": otp_hash,
        "attempts": 0,
        "max_attempts": settings.OTP_MAX_ATTEMPTS,
        "resend_count": 0,
        "last_sent_at": now,
        "used": False,
        "created_at": now,
        "expires_at": expires_at,
    }
    if user_id:
        challenge_doc["user_id"] = user_id
    if pending_user_doc:
        challenge_doc["pending_user_doc"] = pending_user_doc

    await db["otp_challenges"].insert_one(challenge_doc)

    return OtpChallengeResponse(
        challenge_id=challenge_id,
        purpose=purpose,
        masked_email=mask_email(email_norm),
        expires_in_seconds=settings.OTP_EXPIRE_SECONDS,
        delivery_mode=delivery_mode,
        message=message,
        dev_otp_preview=otp_code if (delivery_mode == "dev_console" and settings.APP_ENV != "production") else None,
    )


@router.post("/register", response_model=OtpChallengeResponse, status_code=status.HTTP_200_OK)
async def register(body: RegisterRequest, request: Request) -> OtpChallengeResponse:
    """Step 1 of Registration: Enforces Device Lockout + Temp-Mail Block + Unique Mobile + Email OTP."""
    check_register_rate_limit(get_client_ip(request))
    device_hash = await enforce_device_not_blocked(request, email_norm=body.email)

    # UNCONDITIONALLY block District Officer (verifier) self-registration in ALL environments.
    if body.role == "verifier":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="District Officer accounts cannot self-register. Use official pre-provisioned login credentials.",
        )

    # Reject disposable/temp-mail and nonexistent fake email domains
    email_norm = await validate_real_email(body.email, allow_officer_domain=False)

    db = get_db()
    existing_email = await db["users"].find_one({"email_normalized": email_norm}, {"_id": 1})
    if existing_email is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please login instead.",
        )

    existing_phone = await db["users"].find_one({"phone": body.phone}, {"_id": 1})
    if existing_phone is not None:
        await record_device_registration_attempt(
            device_hash,
            email_norm,
            ip_hash=extract_ip_hash(request),
            violation_reason="Duplicate mobile number reuse attempt",
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This mobile number is already registered with another account. Duplicate mobile numbers are not allowed.",
        )

    # Enforce Cursor-style anti-farming device limit (>2 distinct accounts auto-blocks device)
    await record_device_registration_attempt(device_hash, email_norm, ip_hash=extract_ip_hash(request))

    now = datetime.now(timezone.utc)
    user_id = f"usr_{uuid4().hex[:16]}"
    pw_hash = await hash_password(body.password)

    pending_user_doc: Dict[str, Any] = {
        "_id": user_id,
        "full_name": body.full_name,
        "email": body.email.strip(),
        "email_normalized": email_norm,
        "phone": body.phone,
        "password_hash": pw_hash,
        "role": body.role,
        "district_id": body.district_id,
        "registered_device_hash": device_hash,
        "email_verified": True,
        "kyc_verified": False,
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }

    return await _issue_otp_challenge(
        purpose="register",
        email_raw=body.email,
        email_norm=email_norm,
        full_name=body.full_name,
        device_hash=device_hash,
        pending_user_doc=pending_user_doc,
    )


@router.post("/login", response_model=OtpChallengeResponse, status_code=status.HTTP_200_OK)
async def login(body: LoginRequest, request: Request) -> OtpChallengeResponse:
    """Step 1 of Login: Enforces Device Lockout + Real Email + Argon2id Password + Mandatory Email OTP."""
    email_norm = normalize_email(body.email)
    check_login_rate_limit(get_client_ip(request), email_norm)
    device_hash = await enforce_device_not_blocked(request, email_norm=email_norm)

    # Block temp-mail domains even at login (allows official @odopbharat.gov.in for District Officers)
    await validate_real_email(body.email, allow_officer_domain=True)

    db = get_db()
    user_doc = await db["users"].find_one({"email_normalized": email_norm})
    if user_doc is None:
        await dummy_verify_password(body.password)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    valid_pw = await verify_password(body.password, user_doc.get("password_hash", ""))
    if not user_doc.get("is_active", True) or not valid_pw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    return await _issue_otp_challenge(
        purpose="login",
        email_raw=user_doc["email"],
        email_norm=email_norm,
        full_name=user_doc["full_name"],
        device_hash=device_hash,
        user_id=str(user_doc["_id"]),
    )


@router.post("/verify-otp", response_model=AuthResponse)
async def verify_otp(body: VerifyOtpRequest, request: Request) -> AuthResponse:
    """Step 2 (Mandatory MFA Gate): Atomically verifies & burns 6-digit OTP before issuing JWT."""
    client_ip = get_client_ip(request)
    check_rate_limit(f"otp_verify:ip:{client_ip}", max_requests=20, window_seconds=300)

    db = get_db()
    now = datetime.now(timezone.utc)
    challenge = await db["otp_challenges"].find_one({"challenge_id": body.challenge_id})
    if challenge is None or challenge.get("used"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="OTP session expired or already used. Please request a new OTP.",
        )

    current_device_hash = await enforce_device_not_blocked(request, email_norm=str(challenge.get("email_normalized", "")))
    expected_device_hash = str(challenge.get("device_hash") or "")
    if expected_device_hash and not hmac.compare_digest(expected_device_hash, current_device_hash):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OTP verification must be completed on the same device that requested it.",
        )

    exp = challenge.get("expires_at")
    if isinstance(exp, datetime) and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if not exp or now > exp:
        await db["otp_challenges"].update_one({"challenge_id": body.challenge_id}, {"$set": {"used": True}})
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="OTP has expired. Please request a fresh OTP.",
        )

    max_attempts = int(challenge.get("max_attempts", 5))
    if int(challenge.get("attempts", 0)) >= max_attempts:
        await db["otp_challenges"].update_one({"challenge_id": body.challenge_id}, {"$set": {"used": True}})
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many wrong OTP attempts. Please start login/registration again.",
        )

    if not verify_otp_hash(body.challenge_id, body.otp_code, str(challenge.get("otp_hash", ""))):
        updated = await db["otp_challenges"].find_one_and_update(
            {"challenge_id": body.challenge_id, "used": False},
            {"$inc": {"attempts": 1}},
            return_document=ReturnDocument.AFTER,
        )
        remaining = max(0, max_attempts - int((updated or {}).get("attempts", max_attempts)))
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid OTP code. {remaining} attempt(s) remaining.",
        )

    # Atomic single-use burn prevents TOCTOU / replay attacks on the same OTP
    burned = await db["otp_challenges"].find_one_and_update(
        {"challenge_id": body.challenge_id, "used": False},
        {"$set": {"used": True, "verified_at": now}, "$unset": {"pending_user_doc": "", "otp_hash": ""}},
        return_document=ReturnDocument.BEFORE,
    )
    if burned is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="OTP already consumed. Please request a new OTP.",
        )

    purpose = burned["purpose"]
    if purpose == "register":
        user_doc = dict(burned["pending_user_doc"])
        user_doc["created_at"] = now
        user_doc["updated_at"] = now

        async def _create_records(session: Optional[AsyncIOMotorClientSession]) -> None:
            await db["users"].insert_one(user_doc, session=session)
            if user_doc["role"] == "artisan":
                artisan_doc = {
                    "_id": f"art_{uuid4().hex[:16]}",
                    "user_id": user_doc["_id"],
                    "display_name": user_doc["full_name"],
                    "district_id": user_doc["district_id"],
                    "craft_category": "ODOP Craft",
                    "monthly_capacity": 100,
                    "active_workload": 0,
                    "is_verified_artisan": False,
                    "created_at": now,
                    "updated_at": now,
                }
                await db["artisans"].insert_one(artisan_doc, session=session)

        try:
            await run_in_transaction(_create_records)
        except DuplicateKeyError:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email or mobile number already exists.",
            )
    else:
        user_doc = await db["users"].find_one({"_id": burned["user_id"]})
        if user_doc is None or not user_doc.get("is_active", True):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account is inactive or unavailable.",
            )

    token_bundle = create_access_token(
        user_id=str(user_doc["_id"]),
        role=user_doc["role"],
        district_id=user_doc.get("district_id"),
        token_version=int(user_doc.get("token_version") or 0),
    )
    return AuthResponse(
        access_token=token_bundle["access_token"],
        expires_in_minutes=token_bundle["expires_in_minutes"],
        user=_to_public_user(user_doc),
    )


@router.post("/resend-otp", response_model=OtpChallengeResponse)
async def resend_otp(body: ResendOtpRequest, request: Request) -> OtpChallengeResponse:
    """Rate-limited OTP resend with 30s cooldown and max 3 resends per session."""
    client_ip = get_client_ip(request)
    check_rate_limit(f"otp_resend:ip:{client_ip}", max_requests=10, window_seconds=300)

    settings = get_settings()
    db = get_db()
    now = datetime.now(timezone.utc)
    challenge = await db["otp_challenges"].find_one({"challenge_id": body.challenge_id, "used": False})
    if challenge is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="OTP session expired or invalid. Please restart login/registration.",
        )

    current_device_hash = await enforce_device_not_blocked(request, email_norm=str(challenge.get("email_normalized", "")))
    expected_device_hash = str(challenge.get("device_hash") or "")
    if expected_device_hash and not hmac.compare_digest(expected_device_hash, current_device_hash):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="OTP verification must be completed on the same device that requested it.",
        )

    if int(challenge.get("resend_count", 0)) >= _MAX_RESENDS_PER_CHALLENGE:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Maximum OTP resend limit reached. Please start over.",
        )

    last_sent = challenge.get("last_sent_at")
    if isinstance(last_sent, datetime):
        if last_sent.tzinfo is None:
            last_sent = last_sent.replace(tzinfo=timezone.utc)
        elapsed = (now - last_sent).total_seconds()
        if elapsed < _RESEND_COOLDOWN_SECONDS:
            wait_sec = int(_RESEND_COOLDOWN_SECONDS - elapsed) + 1
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {wait_sec}s before requesting another OTP.",
            )

    new_otp = generate_otp_code()
    new_hash = hash_otp(body.challenge_id, new_otp)
    new_exp = now + timedelta(seconds=settings.OTP_EXPIRE_SECONDS)

    delivery_mode, message = await deliver_otp_email(
        to_email=challenge["email"],
        otp_code=new_otp,
        purpose=challenge["purpose"],
        full_name=challenge["full_name"],
    )

    await db["otp_challenges"].update_one(
        {"challenge_id": body.challenge_id, "used": False},
        {
            "$set": {
                "otp_hash": new_hash,
                "attempts": 0,
                "last_sent_at": now,
                "expires_at": new_exp,
            },
            "$inc": {"resend_count": 1},
        },
    )

    return OtpChallengeResponse(
        challenge_id=body.challenge_id,
        purpose=challenge["purpose"],
        masked_email=mask_email(challenge["email_normalized"]),
        expires_in_seconds=settings.OTP_EXPIRE_SECONDS,
        delivery_mode=delivery_mode,
        message=message,
        dev_otp_preview=new_otp if (delivery_mode == "dev_console" and settings.APP_ENV != "production") else None,
    )


@router.post("/logout")
async def logout(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, str]:
    check_rate_limit(f"logout:{user['_id']}", max_requests=20, window_seconds=60)
    await revoke_token(jti=user["_token_jti"], expires_at=user["_token_exp"])
    return {"status": "logged_out"}


@router.get("/me", response_model=UserPublic)
async def me(user: Dict[str, Any] = Depends(get_current_user)) -> UserPublic:
    return _to_public_user(user)
