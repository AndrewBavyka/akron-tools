"""Общий код для эндпоинтов PDF-инструментов.

Каждый инструмент = одна строка `make_pdf_router(...)`. Контракт совпадает с тем, что уже
шлёт фронтовый useJob/uploadFiles: POST /api/v1/tools/{slug} с повторяющимся полем ``file``
и JSON-строкой ``options``. DRY: вся механика старта — здесь, инструменты не копипастят роут.
"""

import io
import json
from typing import Annotated, Any
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from ...db.models import User
from ...deps import get_current_user, get_db, get_storage
from ...schemas.documents import PdfJobStartResponse
from ...services.documents.base import PdfToolService
from ...services.documents.exceptions import (
    InvalidOptionsError,
    InvalidPdfError,
    PdfTooLargeError,
    TooManyFilesError,
)
from ...storage.base import FileStorage

ALLOWED_PDF_TYPES = {"application/pdf", "application/octet-stream"}
ALLOWED_IMAGE_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/heic",
    "image/heif",
    "image/bmp",
    "image/tiff",
    "application/octet-stream",  # некоторые браузеры так шлют HEIC
}


def parse_options(options_json: str) -> dict[str, object]:
    """Парсит JSON-строку опций из формы. Невалидный JSON → InvalidPdfError."""
    if not options_json.strip():
        return {}
    try:
        parsed = json.loads(options_json)
    except json.JSONDecodeError as exc:
        raise InvalidPdfError(f"Некорректный JSON опций: {exc}") from exc
    if not isinstance(parsed, dict):
        raise InvalidPdfError("options должен быть JSON-объектом")
    return parsed


async def start_pdf_job(
    *,
    service: PdfToolService[Any, Any],
    files: list[UploadFile],
    options: object,
    storage: FileStorage,
    db: AsyncSession,
    user: User,
    accept_types: set[str] = ALLOWED_PDF_TYPES,
) -> UUID:
    """Грузит файлы в MinIO и стартует job через сервис. Возвращает job_id.

    Базовая проверка MIME/размера здесь; полная валидация контента — в worker'е
    (service._validate), чтобы не блокировать HTTP-запрос тяжёлым парсингом.
    ``accept_types`` — допустимые MIME (по умолчанию PDF; для image-инструментов — картинки).
    """
    if not files:
        raise InvalidPdfError("Не переданы файлы")
    if len(files) > service.limits.max_files_per_job:
        raise TooManyFilesError(f"Файлов {len(files)}, максимум {service.limits.max_files_per_job}")

    max_bytes = service.limits.max_file_size_mb * 1024 * 1024
    batch_id = uuid4()
    input_keys: list[str] = []

    for upload in files:
        if upload.content_type and upload.content_type not in accept_types:
            raise InvalidPdfError(f"Недопустимый тип файла: {upload.content_type}")
        content = await upload.read()
        if len(content) > max_bytes:
            raise PdfTooLargeError(f"Файл превышает {service.limits.max_file_size_mb} МБ")
        filename = upload.filename or "input"
        key = f"{service.tool_slug}/inputs/{batch_id}/{filename}"
        content_type = upload.content_type or "application/octet-stream"
        await storage.put(key, io.BytesIO(content), content_type)
        input_keys.append(key)

    return await service.start(user.id, input_keys, options)


def make_pdf_router[O: BaseModel](
    *,
    slug: str,
    service_cls: type[PdfToolService[O, Any]],
    options_model: type[O],
    accept_types: set[str] = ALLOWED_PDF_TYPES,
) -> APIRouter:
    """Собирает роутер `POST /api/v1/tools/{slug}` для PDF-инструмента (DRY).

    Парсит options в `options_model`, создаёт сервис, делегирует в `start_pdf_job`.
    ``accept_types`` — допустимые MIME входных файлов (PDF по умолчанию).
    """
    router = APIRouter(prefix="/api/v1/tools", tags=["documents"])

    @router.post(f"/{slug}", response_model=PdfJobStartResponse, name=f"start_{slug}")
    async def start_tool(
        file: Annotated[list[UploadFile], File()],
        db: Annotated[AsyncSession, Depends(get_db)],
        storage: Annotated[FileStorage, Depends(get_storage)],
        user: Annotated[User, Depends(get_current_user)],
        options: Annotated[str, Form()] = "{}",
    ) -> PdfJobStartResponse:
        try:
            parsed = options_model.model_validate(parse_options(options))
        except ValidationError as exc:
            raise InvalidOptionsError(f"Некорректные опции: {exc.error_count()} ошибок") from exc
        service = service_cls(storage, db)
        job_id = await start_pdf_job(
            service=service,
            files=file,
            options=parsed,
            storage=storage,
            db=db,
            user=user,
            accept_types=accept_types,
        )
        return PdfJobStartResponse(job_id=job_id, status="pending")

    return router
