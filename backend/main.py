from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import get_settings
from db.indexes import ensure_indexes
from db.mongo import close_db, connect_db
from routes import auth, health

MAX_JSON_BODY_BYTES = 1 * 1024 * 1024  # 1 MB cap for JSON APIs


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    db = await connect_db()
    await ensure_indexes(db)
    yield
    await close_db()


settings = get_settings()
show_docs = settings.APP_ENV != "production" or settings.DEMO_MODE

app = FastAPI(
    title="ODOP Bharat API",
    description="AI Onboarding, Cryptographic Provenance & 3D Spatial Intelligence for UP Artisans",
    version="0.2.0",
    docs_url="/docs" if show_docs else None,
    redoc_url="/redoc" if show_docs else None,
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
    return response


# Added LAST so CORSMiddleware is outermost and attaches CORS headers even on 413 responses
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key"],
)

app.include_router(health.router)
app.include_router(auth.router)