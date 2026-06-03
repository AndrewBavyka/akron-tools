import io
import shutil
import zipfile
from typing import Any

import pytest
from httpx import AsyncClient
from PIL import Image
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.storage.minio import MinioStorage
from tests.fixtures.pdfs.generate_pdfs import make_pdf
from tests.integration.documents.conftest import run_job, upload_payload

# Растеризация требует poppler (pdftoppm). На dev-Mac его обычно нет — тогда тесты
# пропускаются; в Docker (poppler есть) они выполняются.
pytestmark = [
    pytest.mark.integration,
    pytest.mark.skipif(shutil.which("pdftoppm") is None, reason="poppler (pdftoppm) недоступен"),
]


async def test_each_page_returns_zip_of_jpg(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-to-jpg",
        files=upload_payload({"in.pdf": make_pdf(5)}),
        data={"options": '{"mode": "each_page", "dpi": 100}'},
    )
    assert resp.status_code == 200, resp.text
    job_id = resp.json()["job_id"]
    await run_job(
        slug="pdf-to-jpg", job_id=job_id, storage=storage, session_factory=session_factory
    )

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    assert got.json()["result_meta"]["pages_count"] == 5
    data = await storage.get(got.json()["result_key"])
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert len(z.namelist()) == 5


async def test_single_long_image(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-to-jpg",
        files=upload_payload({"in.pdf": make_pdf(3)}),
        data={"options": '{"mode": "single_long", "dpi": 100}'},
    )
    job_id = resp.json()["job_id"]
    await run_job(
        slug="pdf-to-jpg", job_id=job_id, storage=storage, session_factory=session_factory
    )

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    data = await storage.get(got.json()["result_key"])
    img = Image.open(io.BytesIO(data))
    assert img.format == "JPEG"


async def test_page_range_subset(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/pdf-to-jpg",
        files=upload_payload({"in.pdf": make_pdf(6)}),
        data={"options": '{"mode": "each_page", "dpi": 100, "page_range": [1, 3, 5]}'},
    )
    job_id = resp.json()["job_id"]
    await run_job(
        slug="pdf-to-jpg", job_id=job_id, storage=storage, session_factory=session_factory
    )

    got = await client.get(f"/api/v1/jobs/{job_id}")
    data = await storage.get(got.json()["result_key"])
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert len(z.namelist()) == 3
