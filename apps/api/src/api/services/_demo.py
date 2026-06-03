import io
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from ..config import Settings
from ..db.models import JobStatus, JobStatusEnum
from ..exceptions import FileTooLargeError
from ..storage.base import FileStorage
from ..tasks._demo import demo_task


class DemoService:
    """Демо-сервис: показывает паттерн (валидация → storage → job → очередь)."""

    def __init__(self, db: AsyncSession, storage: FileStorage, settings: Settings) -> None:
        self._db = db
        self._storage = storage
        self._settings = settings

    async def submit(
        self,
        filename: str,
        content: bytes,
        content_type: str,
        user_id: UUID | None,
    ) -> JobStatus:
        max_bytes = self._settings.max_upload_size_mb * 1024 * 1024
        if len(content) > max_bytes:
            raise FileTooLargeError(f"Файл превышает {self._settings.max_upload_size_mb} МБ")

        job_id = uuid4()
        key = f"_demo/{job_id}/{filename}"
        await self._storage.put(key, io.BytesIO(content), content_type)

        job = JobStatus(
            id=job_id,
            type="_demo",
            status=JobStatusEnum.pending,
            user_id=user_id,
            input_keys=[key],
        )
        self._db.add(job)
        await self._db.commit()
        await self._db.refresh(job)

        demo_task.delay(str(job_id), key)
        return job
