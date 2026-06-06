"""Эндпоинты реестра drop-in инструментов.

  GET  /api/v1/registry          — список инструментов для портала (из registry.json)
  POST /internal/registry/reload — перечитать registry.json в память (после `just apply`)

`/internal/*` — служебный хук (вызывается локально/из just), без аутентификации
пользователя. В проде закрывается на уровне reverse proxy (не публикуется наружу).
"""

from typing import Annotated, Any

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from ..deps import get_registry_service
from ..schemas.registry import ReloadResponse
from ..services.registry import RegistryService

router = APIRouter(tags=["registry"])


@router.get("/api/v1/registry")
async def get_registry(
    service: Annotated[RegistryService, Depends(get_registry_service)],
) -> JSONResponse:
    # by_alias → camelCase для портала; exclude_none → не сериализуем незаданные опции
    # (beta/isFeatured/addedAt и т.п.), чтобы JSON совпадал с TS-типами (optional, не null).
    payload: dict[str, Any] = service.get().model_dump(by_alias=True, exclude_none=True)
    return JSONResponse(content=payload)


@router.post("/internal/registry/reload", response_model=ReloadResponse)
async def reload_registry(
    service: Annotated[RegistryService, Depends(get_registry_service)],
) -> ReloadResponse:
    registry = service.reload()
    return ReloadResponse(reloaded=True, count=len(registry.tools))
