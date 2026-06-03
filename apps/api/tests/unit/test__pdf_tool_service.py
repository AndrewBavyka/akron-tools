import io
from typing import Any
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from api.db.models import JobStatus, JobStatusEnum
from api.services.documents.base import PdfToolService
from api.services.documents.exceptions import PdfProcessingError, TooManyFilesError
from api.services.documents.limits import PdfLimits
from api.storage.inmemory import InMemoryStorage


def make_pdf(pages: int = 1) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    for _ in range(pages):
        c.showPage()
    c.save()
    return buf.getvalue()


class _ConcatTool(PdfToolService[dict[str, Any], bytes]):
    """Тестовый инструмент: «обрабатывает» = возвращает первый файл как есть."""

    tool_slug = "_test-concat"
    limits = PdfLimits(max_files_per_job=3)

    def _load_options(self, raw: dict[str, Any]) -> dict[str, Any]:
        return raw

    async def _process(self, files: list[bytes], options: dict[str, Any]) -> bytes:
        return files[0]


class _BoomTool(_ConcatTool):
    tool_slug = "_test-boom"

    async def _process(self, files: list[bytes], options: dict[str, Any]) -> bytes:
        raise PdfProcessingError("boom")


def _fake_db_with_job(job: JobStatus) -> MagicMock:
    db = MagicMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.get = AsyncMock(return_value=job)
    return db


@pytest.fixture
def storage() -> InMemoryStorage:
    return InMemoryStorage()


async def test_execute_happy_path(storage: InMemoryStorage) -> None:
    job_id = uuid4()
    key = "_test-concat/inputs/in.pdf"
    await storage.put(key, io.BytesIO(make_pdf(2)), "application/pdf")

    job = JobStatus(
        id=job_id,
        type="_test-concat",
        status=JobStatusEnum.pending,
        input_keys=[key],
        options={},
    )
    db = _fake_db_with_job(job)
    service = _ConcatTool(storage, db)

    await service.execute(job_id)

    assert job.status == JobStatusEnum.success
    assert job.result_key and await storage.exists(job.result_key)
    assert job.completed_at is not None


async def test_execute_marks_failure_and_reraises(storage: InMemoryStorage) -> None:
    job_id = uuid4()
    key = "_test-boom/inputs/in.pdf"
    await storage.put(key, io.BytesIO(make_pdf(1)), "application/pdf")

    job = JobStatus(
        id=job_id, type="_test-boom", status=JobStatusEnum.pending, input_keys=[key], options={}
    )
    db = _fake_db_with_job(job)
    service = _BoomTool(storage, db)

    with pytest.raises(PdfProcessingError):
        await service.execute(job_id)

    assert job.status == JobStatusEnum.failure
    assert job.error is not None
    assert job.error["code"] == "PDF_PROCESSING_FAILED"


async def test_validate_rejects_too_many_files(storage: InMemoryStorage) -> None:
    keys = []
    for i in range(4):  # limit = 3
        key = f"_test-concat/inputs/in{i}.pdf"
        await storage.put(key, io.BytesIO(make_pdf(1)), "application/pdf")
        keys.append(key)

    job = JobStatus(
        id=uuid4(), type="_test-concat", status=JobStatusEnum.pending, input_keys=keys, options={}
    )
    db = _fake_db_with_job(job)
    service = _ConcatTool(storage, db)

    with pytest.raises(TooManyFilesError):
        await service.execute(job.id)
    assert job.status == JobStatusEnum.failure


async def test_start_creates_job_and_enqueues(storage: InMemoryStorage, mocker: Any) -> None:
    delay = mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    db = MagicMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    service = _ConcatTool(storage, db)
    user_id = uuid4()

    job_id = await service.start(user_id, ["_test-concat/inputs/a.pdf"], {"k": "v"})

    db.add.assert_called_once()
    created: JobStatus = db.add.call_args.args[0]
    assert created.type == "_test-concat"
    assert created.options == {"k": "v"}
    db.commit.assert_awaited_once()
    delay.assert_called_once_with("_test-concat", str(job_id))
