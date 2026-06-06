"""Эндпоинты реестра drop-in инструментов.

  GET  /api/v1/registry          — список инструментов для портала (из registry.json)
  POST /internal/registry/reload — перечитать registry.json в память (после `just apply`)

`/internal/*` — служебный хук (вызывается локально/из just), без аутентификации
пользователя. В проде закрывается на уровне reverse proxy (не публикуется наружу).
"""

from typing import Annotated

from fastapi import APIRouter, Depends

from ..deps import get_registry_service
from ..schemas.registry import RegistryResponse, ReloadResponse
from ..services.registry import RegistryService

router = APIRouter(tags=["registry"])


@router.get("/api/v1/registry", response_model=RegistryResponse, response_model_by_alias=True)
async def get_registry(
    service: Annotated[RegistryService, Depends(get_registry_service)],
) -> RegistryResponse:
    return service.get()


@router.post("/internal/registry/reload", response_model=ReloadResponse)
async def reload_registry(
    service: Annotated[RegistryService, Depends(get_registry_service)],
) -> ReloadResponse:
    registry = service.reload()
    return ReloadResponse(reloaded=True, count=len(registry.tools))
