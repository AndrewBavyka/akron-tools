import io
from typing import Any

import pytest
from httpx import AsyncClient
from pypdf import PdfReader
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.storage.minio import MinioStorage
from tests.fixtures.pdfs.generate_pdfs import make_corrupted_pdf, make_encrypted_pdf, make_pdf
from tests.integration.documents.conftest import run_job, upload_payload

pytestmark = pytest.mark.integration


async def test_merge_happy_path(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")

    resp = await client.post(
        "/api/v1/tools/pdf-merge",
        files=upload_payload({"a.pdf": make_pdf(2), "b.pdf": make_pdf(3)}),
        data={"options": "{}"},
    )
    assert resp.status_code == 200
    job_id = resp.json()["job_id"]

    await run_job(slug="pdf-merge", job_id=job_id, storage=storage, session_factory=session_factory)

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    assert got.json()["result_url"]

    # Содержимое: число страниц = сумме входных.
    result_key = got.json()["result_key"]
    data = await storage.get(result_key)
    assert len(PdfReader(io.BytesIO(data)).pages) == 5


async def test_merge_requires_two_files(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-merge",
        files=upload_payload({"a.pdf": make_pdf(1)}),
        data={"options": "{}"},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017 — execute пробрасывает доменную ошибку
        await run_job(
            slug="pdf-merge", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "failure"
    assert got.json()["error"]["code"] == "TOO_MANY_FILES"


async def test_merge_encrypted_fails(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-merge",
        files=upload_payload({"a.pdf": make_pdf(1), "b.pdf": make_encrypted_pdf(1)}),
        data={"options": "{}"},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017
        await run_job(
            slug="pdf-merge", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["error"]["code"] == "PDF_ENCRYPTED"


async def test_merge_corrupted_fails(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-merge",
        files=upload_payload({"a.pdf": make_pdf(1), "b.pdf": make_corrupted_pdf()}),
        data={"options": "{}"},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017
        await run_job(
            slug="pdf-merge", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["error"]["code"] in {"PDF_CORRUPTED", "INVALID_PDF"}
