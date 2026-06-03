import io
import zipfile
from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.storage.minio import MinioStorage
from tests.fixtures.pdfs.generate_pdfs import make_pdf
from tests.integration.documents.conftest import run_job, upload_payload

pytestmark = pytest.mark.integration


async def _run_split(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    *,
    pages: int,
    options: str,
) -> dict[str, Any]:
    resp = await client.post(
        "/api/v1/tools/pdf-split",
        files=upload_payload({"in.pdf": make_pdf(pages)}),
        data={"options": options},
    )
    assert resp.status_code == 200, resp.text
    job_id = resp.json()["job_id"]
    await run_job(slug="pdf-split", job_id=job_id, storage=storage, session_factory=session_factory)
    return dict((await client.get(f"/api/v1/jobs/{job_id}")).json())


async def test_split_every_page_returns_zip(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    job = await _run_split(
        client, storage, session_factory, pages=4, options='{"mode": "every_page"}'
    )
    assert job["status"] == "success"
    data = await storage.get(job["result_key"])
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert len(z.namelist()) == 4


async def test_split_by_ranges(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    job = await _run_split(
        client,
        storage,
        session_factory,
        pages=10,
        options='{"mode": "by_ranges", "ranges_text": "1-3,5,7-10"}',
    )
    data = await storage.get(job["result_key"])
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert len(z.namelist()) == 3


async def test_split_invalid_range_fails(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-split",
        files=upload_payload({"in.pdf": make_pdf(3)}),
        data={"options": '{"mode": "by_ranges", "ranges_text": "1-99"}'},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017
        await run_job(
            slug="pdf-split", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "failure"


async def test_split_invalid_options_422(client: AsyncClient, mocker: Any) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    # by_ranges без ranges_text → 422 на этапе валидации опций в роуте.
    resp = await client.post(
        "/api/v1/tools/pdf-split",
        files=upload_payload({"in.pdf": make_pdf(2)}),
        data={"options": '{"mode": "by_ranges"}'},
    )
    assert resp.status_code == 422
