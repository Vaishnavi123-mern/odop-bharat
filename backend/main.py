from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from db.indexes import ensure_indexes
from db.mongo import close_db, connect_db
from routes import auth, batches, health, passports, products, verifier

MAX_JSON_BODY_BYTES = 1 * 1024 * 1024  # 1 MB cap for JSON APIs


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    db = await connect_db()
    await ensure_indexes(db)
    yield
    await close_db()


settings = get_settings()

app = FastAPI(
    title="ODOP Bharat API",
    description="AI Onboarding, Cryptographic Provenance & 3D Spatial Intelligence for UP Artisans",
    version="0.3.0",
    docs_url=None if (settings.APP_ENV == "production" and not settings.DEMO_MODE) else "/docs",
    redoc_url=None if (settings.APP_ENV == "production" and not settings.DEMO_MODE) else "/redoc",
    lifespan=lifespan,
)


@app.middleware("http")
async def security_and_size_middleware(request: Request, call_next) -> Response:
    content_type = request.headers.get("content-type", "")
    content_length = request.headers.get("content-length")
    if (
        content_length
        and content_length.isdigit()
        and "multipart/form-data" not in content_type.lower()
        and int(content_length) > MAX_JSON_BODY_BYTES
    ):
        return JSONResponse(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            content={"detail": "Request payload too large."},
        )

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if request.url.path.startswith("/api/"):
        response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

    if request.url.path.startswith(("/api/auth", "/api/verifier")):
        response.headers["Cache-Control"] = "no-store"

    if settings.APP_ENV in ("staging", "production"):
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"

    return response


# Added LAST so CORSMiddleware is outermost and attaches CORS headers even on 413 responses
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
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
app.include_router(products.router)
app.include_router(batches.router)
app.include_router(verifier.router)
app.include_router(passports.router)