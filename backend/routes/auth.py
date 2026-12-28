from datetime import datetime, timezone
from typing import Any, Dict, Optional
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Request, status
from motor.motor_asyncio import AsyncIOMotorClientSession
from pymongo.errors import DuplicateKeyError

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
from schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserPublic

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _to_public_user(doc: Dict[str, Any]) -> UserPublic:
    return UserPublic(
        id=str(doc["_id"]),
        full_name=doc["full_name"],
        email=doc["email"],
        role=doc["role"],
        district_id=doc.get("district_id"),
        created_at=doc["created_at"],
    )


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
async def register(body: RegisterRequest, request: Request) -> AuthResponse:
    check_register_rate_limit(get_client_ip(request))

    # UNCONDITIONALLY block District Officer (verifier) self-registration in ALL environments.
    # Officers are strictly Login-Only and must be pre-provisioned via `python -m db.seed_officers`.
    if body.role == "verifier":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="District Officer accounts cannot self-register. Use official pre-provisioned login credentials.",
        )

    db = get_db()
    email_norm = normalize_email(body.email)
    now = datetime.now(timezone.utc)
    user_id = f"usr_{uuid4().hex[:16]}"
    pw_hash = await hash_password(body.password)

    user_doc: Dict[str, Any] = {
        "_id": user_id,
        "full_name": body.full_name,
        "email": body.email.strip(),
        "email_normalized": email_norm,
        "password_hash": pw_hash,
        "role": body.role,
        "district_id": body.district_id,
        "kyc_verified": False,
        "is_active": True,
        "created_at": now,
        "updated_at": now,
    }
    if body.phone:
        user_doc["phone"] = body.phone

    async def _create_records(session: Optional[AsyncIOMotorClientSession]) -> None:
        await db["users"].insert_one(user_doc, session=session)
        if body.role == "artisan":
            artisan_doc = {
                "_id": f"art_{uuid4().hex[:16]}",
                "user_id": user_id,
                "display_name": body.full_name,
                "district_id": body.district_id,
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
            detail="An account with this email or phone already exists.",
        )

    token_bundle = create_access_token(
        user_id=user_id,
        role=body.role,
        district_id=body.district_id,
    )
    return AuthResponse(
        access_token=token_bundle["access_token"],
        expires_in_minutes=token_bundle["expires_in_minutes"],
        user=_to_public_user(user_doc),
    )


@router.post("/login", response_model=AuthResponse)
async def login(body: LoginRequest, request: Request) -> AuthResponse:
    email_norm = normalize_email(body.email)
    check_login_rate_limit(get_client_ip(request), email_norm)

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

    token_bundle = create_access_token(
        user_id=str(user_doc["_id"]),
        role=user_doc["role"],
        district_id=user_doc.get("district_id"),
    )
    return AuthResponse(
        access_token=token_bundle["access_token"],
        expires_in_minutes=token_bundle["expires_in_minutes"],
        user=_to_public_user(user_doc),
    )


@router.post("/logout")
async def logout(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, str]:
    check_rate_limit(f"logout:{user['_id']}", max_requests=20, window_seconds=60)
    await revoke_token(jti=user["_token_jti"], expires_at=user["_token_exp"])
    return {"status": "logged_out"}


@router.get("/me", response_model=UserPublic)
async def me(user: Dict[str, Any] = Depends(get_current_user)) -> UserPublic:
    return _to_public_user(user)
