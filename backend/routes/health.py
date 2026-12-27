from typing import Any, Dict

from fastapi import APIRouter, Response, status

from config import get_settings
from db.mongo import check_db_ready

router = APIRouter(prefix="/api", tags=["Health"])


@router.get("/health")
async def health_check(response: Response) -> Dict[str, Any]:
    settings = get_settings()
    db_ok = await check_db_ready()
    if not db_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return {
        "status": "ok" if db_ok else "degraded",
        "service": "odop-bharat-api",
        "env": settings.APP_ENV,
        "db_connected": db_ok,
        "collections_indexed": 15,
    }