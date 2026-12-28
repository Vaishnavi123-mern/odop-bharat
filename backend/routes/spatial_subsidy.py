"""3D Spatial Intelligence (All 75 UP ODOP Districts), 13 Chat Languages & Official UP Subsidy Calculators (Rate-Limited)."""

from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException, Path, Query, Request, status

from core.security import check_rate_limit, get_client_ip
from data.up_odop_catalog import (
    SUPPORTED_CHAT_LANGUAGES,
    get_district_by_id,
    list_districts,
)
from db.mongo import get_db
from schemas.step4 import MDARequest, MarginMoneyRequest
from services.ai_catalog import get_voice_profile
from services.subsidy_engine import calculate_margin_money, calculate_mda_grant

router = APIRouter(prefix="/api", tags=["Spatial & Subsidies"])


@router.get("/spatial/districts")
async def get_all_up_districts(
    request: Request,
    low_export_only: bool = Query(default=False),
    craft_category: Optional[str] = Query(default=None, max_length=60),
) -> Dict[str, Any]:
    """Public endpoint powering the 3D UP Heritage Map (all 75 official UP ODOP districts)."""
    check_rate_limit(f"spatial:{get_client_ip(request)}", max_requests=60, window_seconds=60)
    items = list_districts(low_export_only=low_export_only)
    if craft_category and craft_category.strip():
        needle = craft_category.strip().lower()
        items = [d for d in items if needle in str(d.get("craft_category", "")).lower()]

    all_75 = list_districts(low_export_only=False)
    low_export_count = sum(1 for d in all_75 if d.get("low_export_focus"))
    return {
        "total_up_districts": len(all_75),
        "total_up_gi_tags": 81,
        "up_total_exports_inr_crore": 186000,
        "odop_exports_inr_crore": 93000,
        "low_export_focus_districts_count": low_export_count,
        "returned_count": len(items),
        "districts": items,
    }


@router.get("/spatial/districts/{district_id}")
async def get_single_up_district(
    request: Request,
    district_id: str = Path(..., min_length=5, max_length=12, pattern=r"^UP-[A-Z0-9]{2,6}$"),
) -> Dict[str, Any]:
    """Returns full ODOP metadata + live MongoDB artisan/product counts for a single UP district."""
    check_rate_limit(f"spatial:{get_client_ip(request)}", max_requests=60, window_seconds=60)
    district = get_district_by_id(district_id)
    if district is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"UP district '{district_id}' not found.",
        )

    db = get_db()
    active_products_count = await db["products"].count_documents(
        {"district_id": district_id, "status": "active"}
    )
    artisans_count = await db["artisans"].count_documents({"district_id": district_id})

    return {
        **district,
        "live_stats": {
            "active_products_count": active_products_count,
            "registered_artisans_count": artisans_count,
        },
    }


@router.get("/spatial/languages")
async def get_supported_chat_languages(request: Request) -> Dict[str, Any]:
    """Returns all 13 supported global & Indian chat languages with 100% offline voice profiles."""
    check_rate_limit(f"spatial:{get_client_ip(request)}", max_requests=60, window_seconds=60)
    languages = []
    for code, info in SUPPORTED_CHAT_LANGUAGES.items():
        languages.append(
            {
                "code": code,
                "name": info["name_en"],
                "native_name": info["native_name"],
                "voice_profile": get_voice_profile(code),
            }
        )
    return {"count": len(languages), "languages": languages}


@router.post("/subsidies/margin-money")
async def compute_margin_money_subsidy(request: Request, payload: MarginMoneyRequest) -> Dict[str, Any]:
    """Exact Decimal UP ODOP Margin Money Scheme calculator (zero floating-point drift)."""
    check_rate_limit(f"subsidy:{get_client_ip(request)}", max_requests=40, window_seconds=60)
    return calculate_margin_money(
        project_cost_inr=payload.project_cost_inr,
        beneficiary_category=payload.beneficiary_category,
        district_id=payload.district_id,
    )


@router.post("/subsidies/mda")
async def compute_mda_grant(request: Request, payload: MDARequest) -> Dict[str, Any]:
    """Exact Decimal UP ODOP Marketing Development Assistance (MDA) trade-fair grant calculator."""
    check_rate_limit(f"subsidy:{get_client_ip(request)}", max_requests=40, window_seconds=60)
    return calculate_mda_grant(
        fair_type=payload.fair_type,
        stall_rent_inr=payload.stall_rent_inr,
        airfare_inr=payload.airfare_inr,
        publicity_inr=payload.publicity_inr,
        fairs_attended_this_year=payload.fairs_attended_this_year,
    )
