import asyncio
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Deque, Dict, Optional
from uuid import uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from config import get_settings
from db.mongo import get_db

_ph = PasswordHasher()
_DUMMY_HASH = _ph.hash("odop-bharat-dummy-timing-guard")
_bearer_scheme = HTTPBearer(auto_error=False)

# Bounded sliding-window rate limiter (per-IP+email AND per-account to defeat XFF spoofing)
_RATE_WINDOW_SECONDS = 300
_RATE_MAX_IP_EMAIL = 10
_RATE_MAX_ACCOUNT = 15
_RATE_MAX_LOGIN_IP = 25  # Global per-IP Password Spraying cap across distinct emails
_RATE_MAX_REGISTER_IP = 10
_rate_buckets: Dict[str, Deque[float]] = defaultdict(deque)


def normalize_email(email: str) -> str:
    return email.strip().lower()


async def hash_password(plain_password: str) -> str:
    """Runs Argon2id off the asyncio event loop to prevent CPU-DoS blocking."""
    return await asyncio.to_thread(_ph.hash, plain_password)


async def verify_password(plain_password: str, password_hash: str) -> bool:
    def _verify() -> bool:
        try:
            return _ph.verify(password_hash, plain_password)
        except (VerifyMismatchError, InvalidHashError):
            return False

    return await asyncio.to_thread(_verify)


async def dummy_verify_password(plain_password: str) -> None:
    """Prevents user-enumeration timing differences when email does not exist."""
    def _dummy() -> None:
        try:
            _ph.verify(_DUMMY_HASH, plain_password)
        except Exception:
            pass

    await asyncio.to_thread(_dummy)


def _prune_and_check(
    bucket_key: str,
    max_attempts: int,
    detail: str,
    window_seconds: int = _RATE_WINDOW_SECONDS,
) -> None:
    now = datetime.now(timezone.utc).timestamp()
    if len(_rate_buckets) > 5000:
        stale_keys = [
            k for k, dq in _rate_buckets.items()
            if not dq or (now - dq[-1]) > _RATE_WINDOW_SECONDS
        ]
        for k in stale_keys:
            _rate_buckets.pop(k, None)

    dq = _rate_buckets[bucket_key]
    while dq and (now - dq[0]) > window_seconds:
        dq.popleft()

    if len(dq) >= max_attempts:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=detail,
        )
    dq.append(now)


def check_rate_limit(
    bucket_key: str,
    max_requests: int = 30,
    window_seconds: int = 60,
    detail: str = "Too many requests. Please slow down and try again shortly.",
) -> None:
    """Generic sliding-window rate limiter used across API routes."""
    _prune_and_check(bucket_key, max_requests, detail, window_seconds=window_seconds)


def check_login_rate_limit(client_ip: str, email_norm: str) -> None:
    msg = "Too many login attempts. Please wait 5 minutes and try again."
    _prune_and_check(f"login:ip:{client_ip}", _RATE_MAX_LOGIN_IP, msg)
    _prune_and_check(f"login:ip_email:{client_ip}:{email_norm}", _RATE_MAX_IP_EMAIL, msg)
    _prune_and_check(f"login:acct:{email_norm}", _RATE_MAX_ACCOUNT, msg)


def check_register_rate_limit(client_ip: str) -> None:
    _prune_and_check(
        f"register:ip:{client_ip}",
        _RATE_MAX_REGISTER_IP,
        "Too many registration attempts from this network. Please wait 5 minutes.",
    )


def create_access_token(
    user_id: str,
    role: str,
    district_id: Optional[str] = None,
    token_version: int = 0,
) -> Dict[str, Any]:
    settings = get_settings()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=settings.JWT_EXPIRE_MINUTES)
    jti = str(uuid4())

    payload = {
        "sub": user_id,
        "role": role,
        "district_id": district_id,
        "jti": jti,
        "type": "access",
        "tv": int(token_version or 0),
        "iat": int(now.timestamp()),
        "exp": int(expires_at.timestamp()),
    }
    token = jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return {
        "access_token": token,
        "jti": jti,
        "expires_at": expires_at,
        "expires_in_minutes": settings.JWT_EXPIRE_MINUTES,
    }


def decode_access_token(token: str) -> Dict[str, Any]:
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[settings.JWT_ALGORITHM],
            options={"require": ["sub", "role", "jti", "exp", "iat"]},
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please log in again.",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )

    if payload.get("type") != "access":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type.",
        )
    return payload


async def revoke_token(jti: str, expires_at: datetime) -> None:
    db = get_db()
    await db["revoked_tokens"].update_one(
        {"jti": jti},
        {"$setOnInsert": {"jti": jti, "expires_at": expires_at, "revoked_at": datetime.now(timezone.utc)}},
        upsert=True,
    )


async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> Dict[str, Any]:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials missing.",
        )

    payload = decode_access_token(credentials.credentials)
    db = get_db()

    revoked = await db["revoked_tokens"].find_one({"jti": payload["jti"]}, {"_id": 1})
    if revoked is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has been revoked. Please log in again.",
        )

    user = await db["users"].find_one({"_id": payload["sub"]}, {"password_hash": 0})
    if user is None or not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
        )

    token_tv = int(payload.get("tv") or 0)
    current_tv = int(user.get("token_version") or 0)
    if token_tv < current_tv:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session invalidated by security containment. Please log in again.",
        )

    user["_token_jti"] = payload["jti"]
    user["_token_exp"] = datetime.fromtimestamp(int(payload["exp"]), tz=timezone.utc)
    return user


def require_roles(*allowed_roles: str) -> Callable:
    async def _guard(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if user.get("role") not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return user

    return _guard


def get_client_ip(request: Request) -> str:
    """Uses direct socket peer IP (or rightmost proxy IP) to prevent XFF header spoofing."""
    if request.client and request.client.host:
        return request.client.host
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return "unknown"
