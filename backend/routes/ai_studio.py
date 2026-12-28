"""100% Offline Privacy-First AI Craft Studio Routes (Artisan-Only, Zero External API Calls)."""

from typing import Any, Dict

from fastapi import APIRouter, Depends

from core.security import check_rate_limit, require_roles
from schemas.step4 import AICatalogGenerateRequest, AICatalogGenerateResponse
from services.ai_catalog import generate_craft_listing

router = APIRouter(prefix="/api/ai", tags=["Offline AI Craft Studio"])


@router.post("/catalog-generate", response_model=AICatalogGenerateResponse)
async def ai_generate_craft_catalog(
    payload: AICatalogGenerateRequest,
    user: Dict[str, Any] = Depends(require_roles("artisan")),
) -> Dict[str, Any]:
    """Generates bilingual EN/HI ODOP listing, GI heritage note & price band 100% OFFLINE."""
    check_rate_limit(
        f"ai_catalog:{user['_id']}",
        max_requests=20,
        window_seconds=60,
        detail="Too many catalog generation requests. Please wait a minute.",
    )
    return await generate_craft_listing(
        craft_notes=payload.craft_notes,
        district_id=payload.district_id,
        base_price_inr=payload.base_price_inr,
        material=payload.material,
        mode="offline",
    )
