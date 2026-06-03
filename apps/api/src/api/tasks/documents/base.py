"""Универсальная Celery-задача для всех PDF-инструментов.

Резолвит сервис по slug и вызывает его async-`execute` через asyncio.run (как _demo).
Не ретраим — пользователь сам перезапустит.
"""

import asyncio
from typing import Any
from uuid import UUID

from celery import shared_task

from ...config import settings
from ...db.session import session_scope
from ...logging import get_logger
from ...services.documents.registry import resolve_pdf_service
from ...storage.minio import MinioStorage

logger = get_logger("api.tasks.documents")


async def _run(tool_slug: str, job_id: str) -> None:
    storage = MinioStorage(settings)
    # session_scope создаёт engine на текущий event loop и диспозит его в конце —
    # безопасно для Celery (каждый job в своём asyncio.run).
    async with session_scope() as session:
        service = resolve_pdf_service(tool_slug, storage, session)
        await service.execute(UUID(job_id))


@shared_task(  # type: ignore[untyped-decorator]  # Celery-декоратор без аннотаций
    bind=True,
    name="run_pdf_tool",
    autoretry_for=(),  # не ретраить
    time_limit=300,
    soft_time_limit=280,
)
def run_pdf_tool(self: Any, tool_slug: str, job_id: str) -> dict[str, str]:
    logger.info("run_pdf_tool.start", tool_slug=tool_slug, job_id=job_id)
    asyncio.run(_run(tool_slug, job_id))
    logger.info("run_pdf_tool.done", tool_slug=tool_slug, job_id=job_id)
    return {"tool_slug": tool_slug, "job_id": job_id}
