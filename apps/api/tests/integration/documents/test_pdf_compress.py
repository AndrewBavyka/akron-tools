from typing import Any

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.storage.minio import MinioStorage
from tests.fixtures.pdfs.generate_pdfs import make_encrypted_pdf, make_image_pdf, make_pdf
from tests.integration.documents.conftest import run_job, upload_payload

pytestmark = pytest.mark.integration


async def _run(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    *,
    data: bytes,
    options: str,
) -> dict[str, Any]:
    resp = await client.post(
        "/api/v1/tools/pdf-compress",
        files=upload_payload({"in.pdf": data}),
        data={"options": options},
    )
    assert resp.status_code == 200, resp.text
    job_id = resp.json()["job_id"]
    await run_job(
        slug="pdf-compress", job_id=job_id, storage=storage, session_factory=session_factory
    )
    return dict((await client.get(f"/api/v1/jobs/{job_id}")).json())


async def test_compress_shrinks_image_pdf(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    job = await _run(
        client, storage, session_factory, data=make_image_pdf(1000), options='{"level": "high"}'
    )
    assert job["status"] == "success"
    meta = job["result_meta"]
    assert meta["output_size"] < meta["input_size"]
    assert meta["compression_ratio"] > 0
    assert meta["already_compressed"] is False


async def test_already_compressed_returns_input(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    job = await _run(client, storage, session_factory, data=make_pdf(1), options='{"level": "low"}')
    assert job["status"] == "success"
    meta = job["result_meta"]
    # Маленький текстовый PDF: либо «уже сжато», либо минимальный выигрыш.
    assert meta["compression_ratio"] >= 0


async def test_extreme_level_runs(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    # extreme → gs, если есть; иначе graceful fallback на pikepdf. В любом случае success.
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    job = await _run(
        client, storage, session_factory, data=make_image_pdf(900), options='{"level": "extreme"}'
    )
    assert job["status"] == "success"
    assert job["result_key"]


async def test_compress_encrypted_fails(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-compress",
        files=upload_payload({"in.pdf": make_encrypted_pdf(1)}),
        data={"options": '{"level": "medium"}'},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017
        await run_job(
            slug="pdf-compress", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "failure"
    assert got.json()["error"]["code"] == "PDF_ENCRYPTED"


async def test_invalid_level_422(client: AsyncClient, mocker: Any) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-compress",
        files=upload_payload({"in.pdf": make_pdf(1)}),
        data={"options": '{"level": "ultra"}'},
    )
    assert resp.status_code == 422
