import io
from abc import ABC, abstractmethod
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy.ext.asyncio import AsyncSession

from ...db.models import JobStatus, JobStatusEnum
from ...storage.base import FileStorage
from .exceptions import PdfProcessingError, TooManyFilesError
from .limits import DEFAULT_LIMITS, PdfLimits
from .pdf_validation import validate_pdf_file


class PdfToolService[InputT, OutputT](ABC):
    """Базовый класс всех PDF-инструментов.

    Реализует общий пайплайн: валидация → загрузка из MinIO → _process → сохранение →
    обновление job_status. Наследники реализуют только ``_process`` (бизнес-логику) и
    сериализацию опций. Здесь НЕТ бизнес-логики — только пайплайн.
    """

    tool_slug: str  # переопределить в наследнике
    limits: PdfLimits = DEFAULT_LIMITS
    result_content_type: str = "application/pdf"
    result_extension: str = "pdf"

    def __init__(self, storage: FileStorage, db: AsyncSession) -> None:
        self.storage = storage
        self.db = db

    # --- Публичный API ----------------------------------------------------

    async def start(self, user_id: UUID | None, input_keys: list[str], options: InputT) -> UUID:
        """Создаёт job, ставит в очередь Celery, возвращает job_id."""
        job_id = uuid4()
        job = JobStatus(
            id=job_id,
            type=self.tool_slug,
            status=JobStatusEnum.pending,
            user_id=user_id,
            input_keys=input_keys,
            options=self._dump_options(options),
        )
        self.db.add(job)
        await self.db.commit()

        # Ленивый импорт — избегаем цикла base ↔ tasks ↔ registry.
        from ...tasks.documents.base import run_pdf_tool

        run_pdf_tool.delay(self.tool_slug, str(job_id))
        return job_id

    async def execute(self, job_id: UUID) -> None:
        """Выполняется в Celery worker'е (через asyncio.run)."""
        job = await self._load_job(job_id)
        try:
            job.status = JobStatusEnum.running
            await self.db.commit()

            options = self._load_options(job.options)
            input_files = await self._download_inputs(job.input_keys)
            self._validate(input_files, options)

            result = await self._process(input_files, options)
            data, meta = self._split_result(result)
            result_key = await self._upload_bytes(data, job_id)

            await self._mark_success(job, result_key, meta)
        except Exception as exc:
            await self._mark_failed(job, exc)
            raise

    # --- Переопределяемое наследником ------------------------------------

    @abstractmethod
    async def _process(self, files: list[bytes], options: InputT) -> OutputT:
        """Конкретная логика инструмента. Возвращает результат (по умолчанию — bytes PDF)."""
        ...

    def _dump_options(self, options: InputT) -> dict[str, Any]:
        """Сериализует опции в JSON-совместимый dict для хранения в job.options."""
        if isinstance(options, dict):
            return options
        model_dump = getattr(options, "model_dump", None)
        if callable(model_dump):
            return dict(model_dump())
        return {}

    @abstractmethod
    def _load_options(self, raw: dict[str, Any]) -> InputT:
        """Восстанавливает опции из job.options (обратное к _dump_options)."""
        ...

    def _validate_specific(self, files: list[bytes], options: InputT) -> None:  # noqa: B027
        """Опциональный хук доп. валидации инструмента (по умолчанию — без проверок,
        поэтому не abstractmethod: переопределять не обязательно)."""

    def _split_result(self, result: OutputT) -> tuple[bytes, dict[str, Any]]:
        """Разбирает результат _process: либо bytes, либо (bytes, meta).

        meta — JSON-совместимый dict с метриками для UI (опционально). Pydantic-модель
        meta сериализуется через model_dump.
        """
        if isinstance(result, bytes):
            return result, {}
        if isinstance(result, tuple) and len(result) == 2 and isinstance(result[0], bytes):
            raw_meta = result[1]
            model_dump = getattr(raw_meta, "model_dump", None)
            meta = (
                dict(model_dump(mode="json"))
                if callable(model_dump)
                else (raw_meta if isinstance(raw_meta, dict) else {})
            )
            return result[0], meta
        raise PdfProcessingError("Результат инструмента не является bytes или (bytes, meta)")

    # --- Внутренний пайплайн ---------------------------------------------

    def _validate(self, files: list[bytes], options: InputT) -> None:
        if len(files) > self.limits.max_files_per_job:
            raise TooManyFilesError(
                f"Файлов {len(files)}, максимум {self.limits.max_files_per_job}"
            )
        total = sum(len(f) for f in files)
        if total > self.limits.max_total_size_mb * 1024 * 1024:
            from .exceptions import PdfTooLargeError

            raise PdfTooLargeError(f"Суммарный размер превышает {self.limits.max_total_size_mb} МБ")
        for data in files:
            validate_pdf_file(data, self.limits)
        self._validate_specific(files, options)

    async def _load_job(self, job_id: UUID) -> JobStatus:
        job = await self.db.get(JobStatus, job_id)
        if job is None:
            raise PdfProcessingError(f"Job {job_id} не найден")
        return job

    async def _download_inputs(self, input_keys: list[str]) -> list[bytes]:
        return [await self.storage.get(key) for key in input_keys]

    async def _upload_bytes(self, data: bytes, job_id: UUID) -> str:
        key = f"{self.tool_slug}/{job_id}/result.{self.result_extension}"
        await self.storage.put(key, io.BytesIO(data), self.result_content_type)
        return key

    async def _mark_success(
        self, job: JobStatus, result_key: str, meta: dict[str, Any] | None = None
    ) -> None:
        job.status = JobStatusEnum.success
        job.result_key = result_key
        job.result_meta = meta or {}
        job.completed_at = datetime.now(UTC)
        await self.db.commit()

    async def _mark_failed(self, job: JobStatus, exc: Exception) -> None:
        from ...exceptions import DomainError

        code = exc.code if isinstance(exc, DomainError) else "PDF_PROCESSING_FAILED"
        job.status = JobStatusEnum.failure
        job.error = {"code": code, "message": str(exc)}
        job.completed_at = datetime.now(UTC)
        await self.db.commit()
