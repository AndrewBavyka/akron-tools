from datetime import timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import Settings
from ..db.models import JobStatus, JobStatusEnum
from ..deps import get_db, get_settings, get_storage
from ..exceptions import JobNotFoundError
from ..schemas.common import JobStatusResponse
from ..storage.base import FileStorage

router = APIRouter(prefix="/api/v1/jobs", tags=["jobs"])


@router.get("/{job_id}", response_model=JobStatusResponse)
async def get_job(
    job_id: UUID,
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[FileStorage, Depends(get_storage)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> JobStatusResponse:
    job = await db.get(JobStatus, job_id)
    if job is None:
        raise JobNotFoundError(str(job_id))
    result = JobStatusResponse.model_validate(job)
    if job.status == JobStatusEnum.success and job.result_key:
        result.result_url = await storage.presigned_url(
            job.result_key, timedelta(hours=settings.file_ttl_hours)
        )
    return result
