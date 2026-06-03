from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest

from api.config import Settings
from api.db.models import JobStatusEnum
from api.exceptions import FileTooLargeError
from api.services._demo import DemoService
from api.storage.inmemory import InMemoryStorage


def _settings() -> Settings:
    return Settings(
        database_url="postgresql+asyncpg://user:pass@localhost/db",
        minio_access_key="key",
        minio_secret_key="secret",
        max_upload_size_mb=1,
    )


@pytest.fixture
def fake_db() -> MagicMock:
    db = MagicMock()
    db.add = MagicMock()
    db.commit = AsyncMock()
    db.refresh = AsyncMock()
    return db


async def test_submit_happy_path(fake_db: MagicMock, monkeypatch: pytest.MonkeyPatch) -> None:
    storage = InMemoryStorage()
    delay = MagicMock()
    monkeypatch.setattr("api.services._demo.demo_task.delay", delay)
    service = DemoService(fake_db, storage, _settings())

    job = await service.submit("report.txt", b"hello world", "text/plain", uuid4())

    assert job.type == "_demo"
    assert job.status == JobStatusEnum.pending
    assert job.input_keys and await storage.exists(job.input_keys[0])
    fake_db.add.assert_called_once()
    fake_db.commit.assert_awaited_once()
    delay.assert_called_once()


async def test_submit_rejects_too_large(fake_db: MagicMock) -> None:
    storage = InMemoryStorage()
    service = DemoService(fake_db, storage, _settings())  # лимит 1 МБ
    oversized = b"x" * (2 * 1024 * 1024)

    with pytest.raises(FileTooLargeError):
        await service.submit("big.bin", oversized, "application/octet-stream", None)

    fake_db.add.assert_not_called()
