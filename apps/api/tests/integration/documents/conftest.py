"""Хелперы интеграционных тестов PDF-инструментов.

Celery-воркер в тестах не запущен, поэтому `.delay` мокается, а пайплайн прогоняется
вручную: `execute(job_id)` с тем же тестовым storage/session. Это проверяет реальный путь
upload → MinIO → process → MinIO → job_status на настоящих PG/MinIO (testcontainers).
"""

from collections.abc import Mapping
from uuid import UUID

import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.config import Settings
from api.services.documents.registry import resolve_pdf_service
from api.storage.minio import MinioStorage


@pytest_asyncio.fixture
async def storage(test_settings: Settings) -> MinioStorage:
    s = MinioStorage(test_settings)
    await s.ensure_bucket()
    return s


async def run_job(
    *,
    slug: str,
    job_id: UUID,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
) -> None:
    """Прогоняет job через сервис (имитация Celery-воркера)."""
    async with session_factory() as session:
        service = resolve_pdf_service(slug, storage, session)
        await service.execute(job_id)


def upload_payload(files: Mapping[str, bytes]) -> list[tuple[str, tuple[str, bytes, str]]]:
    """Формирует multipart-поле `file` (повторяющееся) для httpx."""
    return [("file", (name, data, "application/pdf")) for name, data in files.items()]
