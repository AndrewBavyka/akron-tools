"""Integration-тесты пайплайна _demo на реальных PG + Redis + MinIO (testcontainers).

Требуют Docker (skipif в integration/conftest.py). Celery-задача здесь мокается:
завершение задачи воркером проверяется отдельно (вживую) — демо-task делает
`asyncio.run`, что несовместимо с eager-режимом внутри async-запроса.
"""

from uuid import UUID

import pytest
from httpx import AsyncClient
from pytest_mock import MockerFixture
from sqlalchemy.ext.asyncio import AsyncSession

from api.db.models import JobStatus, JobStatusEnum


@pytest.mark.integration
async def test_demo_upload_creates_job_and_stores_file(
    client: AsyncClient,
    mocker: MockerFixture,
) -> None:
    mocker.patch("api.services._demo.demo_task.delay")  # не дёргаем брокер

    response = await client.post(
        "/api/v1/tools/_demo",
        files={"file": ("report.txt", b"hello world", "text/plain")},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "pending"

    got = await client.get(f"/api/v1/jobs/{body['job_id']}")
    assert got.status_code == 200
    assert got.json()["status"] == "pending"
    assert got.json()["result_url"] is None


@pytest.mark.integration
async def test_completed_job_returns_presigned_url(
    client: AsyncClient,
    db_session: AsyncSession,
    mocker: MockerFixture,
) -> None:
    mocker.patch("api.services._demo.demo_task.delay")

    response = await client.post(
        "/api/v1/tools/_demo",
        files={"file": ("result.txt", b"data", "text/plain")},
    )
    job_id = UUID(response.json()["job_id"])

    # Помечаем job успешным вручную (как сделал бы Celery-воркер).
    job = await db_session.get(JobStatus, job_id)
    assert job is not None
    job.status = JobStatusEnum.success
    job.result_key = job.input_keys[0]
    await db_session.commit()

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    assert got.json()["result_url"]  # presigned URL из реального MinIO
