import io
from typing import Any

import pytest
from httpx import AsyncClient
from pypdf import PdfReader
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.storage.minio import MinioStorage
from tests.fixtures.pdfs.generate_pdfs import make_pdf
from tests.integration.documents.conftest import run_job, upload_payload

pytestmark = pytest.mark.integration


async def test_rotate_all_pages(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-rotate",
        files=upload_payload({"in.pdf": make_pdf(3)}),
        data={"options": '{"angle": 90}'},
    )
    assert resp.status_code == 200, resp.text
    job_id = resp.json()["job_id"]
    await run_job(
        slug="pdf-rotate", job_id=job_id, storage=storage, session_factory=session_factory
    )

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    data = await storage.get(got.json()["result_key"])
    reader = PdfReader(io.BytesIO(data))
    assert all(p.rotation == 90 for p in reader.pages)


async def test_rotate_selected_pages(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-rotate",
        files=upload_payload({"in.pdf": make_pdf(3)}),
        data={"options": '{"angle": 180, "pages": [2]}'},
    )
    job_id = resp.json()["job_id"]
    await run_job(
        slug="pdf-rotate", job_id=job_id, storage=storage, session_factory=session_factory
    )

    data = await storage.get((await client.get(f"/api/v1/jobs/{job_id}")).json()["result_key"])
    reader = PdfReader(io.BytesIO(data))
    assert [p.rotation for p in reader.pages] == [0, 180, 0]


async def test_rotate_page_out_of_bounds_fails(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-rotate",
        files=upload_payload({"in.pdf": make_pdf(2)}),
        data={"options": '{"angle": 90, "pages": [9]}'},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017
        await run_job(
            slug="pdf-rotate", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "failure"


async def test_rotate_invalid_angle_422(client: AsyncClient, mocker: Any) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-rotate",
        files=upload_payload({"in.pdf": make_pdf(1)}),
        data={"options": '{"angle": 45}'},  # не входит в RotateAngle
    )
    assert resp.status_code == 422
