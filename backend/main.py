import os
from contextlib import asynccontextmanager
from typing import AsyncIterator
from urllib.parse import urlparse

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from db.indexes import ensure_indexes
from db.mongo import close_db, connect_db
from routes import (
    ai_studio,
    auth,
    batches,
    commerce,
    customer_cart,
    customer_payments_invoice,
    customer_profile,
    customer_reviews_tracking,
    device_appeals,
    escrow_governance,
    officer_sentinel,
    health,
    inquiries,
    kyc,
    passports,
    products,
    seller_studio,
    spatial_subsidy,
    verifier,
)

MAX_JSON_BODY_BYTES = 1 * 1024 * 1024  # 1 MB hard cap for JSON APIs


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    db = await connect_db()
    await ensure_indexes(db)
    yield
    await close_db()


settings = get_settings()

app = FastAPI(
    title="ODOP Bharat API",
    description="Privacy-First AI Onboarding, Cryptographic Provenance, Aadhaar ADV Vault & 3D Spatial Intelligence for UP Artisans",
    version="0.4.3",
    docs_url=None if (settings.APP_ENV == "production" and not settings.DEMO_MODE) else "/docs",
    redoc_url=None if (settings.APP_ENV == "production" and not settings.DEMO_MODE) else "/redoc",
    lifespan=lifespan,
)


@app.middleware("http")
async def security_and_size_middleware(request: Request, call_next) -> Response:
    content_type = request.headers.get("content-type", "").lower()
    is_multipart = "multipart/form-data" in content_type
    content_length = request.headers.get("content-length")
    transfer_encoding = request.headers.get("transfer-encoding", "").lower()

    # 1. Reject chunked non-multipart write requests without Content-Length (RFC 9110 411 — zero RAM / zero hang)
    if (
        request.method in ("POST", "PUT", "PATCH")
        and not is_multipart
        and not content_length
        and "chunked" in transfer_encoding
    ):
        return JSONResponse(
            status_code=status.HTTP_411_LENGTH_REQUIRED,
            content={"detail": "Content-Length header is required for JSON requests."},
        )

    # 2. Fast-reject oversized declared Content-Length (> 1 MB)
    if content_length and content_length.isdigit() and not is_multipart and int(content_length) > MAX_JSON_BODY_BYTES:
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content={"detail": "Request payload too large."},
        )

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    response.headers["Cross-Origin-Resource-Policy"] = "same-site"
    response.headers["X-Permitted-Cross-Domain-Policies"] = "none"

    if request.url.path.startswith("/api/"):
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

    if request.url.path.startswith(("/api/auth", "/api/verifier", "/api/kyc", "/api/inquiries", "/api/orders", "/api/seller", "/api/customer", "/api/officer", "/api/support")):
        response.headers["Cache-Control"] = "no-store"

    if settings.APP_ENV in ("staging", "production"):
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response


# DNS Rebinding / Host Header Injection defense
_env_hosts = [h.strip() for h in os.getenv("ALLOWED_HOSTS", "").split(",") if h.strip()]
_cors_hosts = [urlparse(u).hostname for u in settings.cors_origin_list if urlparse(u).hostname]
_allowed_hosts = sorted(set(["127.0.0.1", "localhost", "testserver", "*.onrender.com", *_env_hosts, *_cors_hosts]))
app.add_middleware(TrustedHostMiddleware, allowed_hosts=_allowed_hosts)

# Added LAST so CORSMiddleware is outermost and attaches CORS headers even on 411/413/403 responses
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-Device-ID"],
)


@app.exception_handler(Exception)
async def global_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
    """Prevents internal stack traces, DB URIs, or secret leakage on unexpected errors."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "Internal server error. Please try again later."},
    )


app.include_router(health.router)
app.include_router(auth.router)
app.include_router(device_appeals.router)
app.include_router(kyc.router)
app.include_router(products.router)
app.include_router(batches.router)
app.include_router(verifier.router)
app.include_router(passports.router)
app.include_router(spatial_subsidy.router)
app.include_router(ai_studio.router)
app.include_router(inquiries.router)
app.include_router(commerce.router)
app.include_router(seller_studio.router)
app.include_router(customer_profile.router)
app.include_router(customer_cart.router)
app.include_router(customer_reviews_tracking.router)
app.include_router(customer_payments_invoice.router)
app.include_router(escrow_governance.router)
app.include_router(officer_sentinel.router)
