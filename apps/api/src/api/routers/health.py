from typing import Annotated

import redis.asyncio as aioredis
from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from ..deps import get_db, get_redis, get_storage
from ..storage.base import FileStorage

router = APIRouter(tags=["health"])


@router.get("/health")
async def health() -> dict[str, str]:
    """Liveness — процесс жив."""
    return {"status": "ok"}


@router.get("/ready")
async def ready(
    response: Response,
    db: Annotated[AsyncSession, Depends(get_db)],
    redis: Annotated[aioredis.Redis, Depends(get_redis)],
    storage: Annotated[FileStorage, Depends(get_storage)],
) -> dict[str, object]:
    """Readiness — проверяет зависимости. 503, если что-то недоступно."""
    checks: dict[str, bool] = {}

    try:
        await db.execute(text("SELECT 1"))
        checks["postgres"] = True
    except Exception:
        checks["postgres"] = False

    try:
        await redis.ping()
        checks["redis"] = True
    except Exception:
        checks["redis"] = False

    try:
        # Любой ответ без исключения = MinIO доступен (объекта может и не быть).
        await storage.exists("__readiness_probe__")
        checks["minio"] = True
    except Exception:
        checks["minio"] = False

    healthy = all(checks.values())
    if not healthy:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return {"status": "ok" if healthy else "degraded", "checks": checks}
