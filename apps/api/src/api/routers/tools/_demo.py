from typing import Annotated

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from ...config import Settings
from ...db.models import User
from ...deps import get_current_user, get_db, get_settings, get_storage
from ...schemas._demo import DemoSubmitResponse
from ...services._demo import DemoService
from ...storage.base import FileStorage

router = APIRouter(prefix="/api/v1/tools", tags=["tools"])


@router.post("/_demo", response_model=DemoSubmitResponse)
async def submit_demo(
    file: Annotated[UploadFile, File()],
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[FileStorage, Depends(get_storage)],
    settings: Annotated[Settings, Depends(get_settings)],
    user: Annotated[User, Depends(get_current_user)],
) -> DemoSubmitResponse:
    content = await file.read()
    service = DemoService(db, storage, settings)
    job = await service.submit(
        file.filename or "upload.bin",
        content,
        file.content_type or "application/octet-stream",
        user.id,
    )
    return DemoSubmitResponse(job_id=job.id, status=job.status.value)
