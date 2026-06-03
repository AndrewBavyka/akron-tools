"""Демо Celery-задача: имитирует тяжёлую обработку и помечает job успешным."""

import asyncio
import time
from datetime import UTC, datetime
from uuid import UUID

from ..celery_app import celery_app
from ..db.models import JobStatus, JobStatusEnum
from ..db.session import SessionLocal
from ..logging import get_logger

logger = get_logger("api.tasks.demo")


async def _complete_job(job_id: UUID, result_key: str) -> None:
    async with SessionLocal() as session:
        job = await session.get(JobStatus, job_id)
        if job is None:
            return
        job.status = JobStatusEnum.success
        job.result_key = result_key
        job.completed_at = datetime.now(UTC)
        await session.commit()


@celery_app.task(name="demo_task")  # type: ignore[untyped-decorator]  # Celery без аннотаций
def demo_task(job_id: str, file_key: str) -> dict[str, str]:
    logger.info("demo_task.start", job_id=job_id, file_key=file_key)
    time.sleep(5)
    # Celery-задача синхронная; для async-БД оборачиваем в asyncio.run.
    asyncio.run(_complete_job(UUID(job_id), file_key))
    logger.info("demo_task.done", job_id=job_id)
    return {"job_id": job_id, "status": "success"}
