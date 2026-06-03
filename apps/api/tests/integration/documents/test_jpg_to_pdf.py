import io
from typing import Any

import pytest
from httpx import AsyncClient
from pypdf import PdfReader
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from api.storage.minio import MinioStorage
from tests.fixtures.pdfs.generate_pdfs import make_heic, make_image
from tests.integration.documents.conftest import run_job

pytestmark = pytest.mark.integration


def _img_payload(items: list[tuple[str, bytes, str]]) -> list[tuple[str, tuple[str, bytes, str]]]:
    return [("file", (name, data, mime)) for name, data, mime in items]


async def test_single_image_to_pdf(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/jpg-to-pdf",
        files=_img_payload([("a.jpg", make_image("JPEG"), "image/jpeg")]),
        data={"options": "{}"},
    )
    assert resp.status_code == 200, resp.text
    job_id = resp.json()["job_id"]
    await run_job(
        slug="jpg-to-pdf", job_id=job_id, storage=storage, session_factory=session_factory
    )

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    data = await storage.get(got.json()["result_key"])
    assert len(PdfReader(io.BytesIO(data)).pages) == 1


async def test_multiple_formats_including_heic(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/jpg-to-pdf",
        files=_img_payload(
            [
                ("a.jpg", make_image("JPEG"), "image/jpeg"),
                ("b.png", make_image("PNG", mode="RGBA"), "image/png"),
                ("c.webp", make_image("WEBP"), "image/webp"),
                ("d.heic", make_heic(), "image/heic"),
            ]
        ),
        data={"options": '{"page_size": "A4"}'},
    )
    assert resp.status_code == 200, resp.text
    job_id = resp.json()["job_id"]
    await run_job(
        slug="jpg-to-pdf", job_id=job_id, storage=storage, session_factory=session_factory
    )

    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "success"
    data = await storage.get(got.json()["result_key"])
    assert len(PdfReader(io.BytesIO(data)).pages) == 4


async def test_invalid_image_fails(
    client: AsyncClient,
    storage: MinioStorage,
    session_factory: async_sessionmaker[AsyncSession],
    mocker: Any,
) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/jpg-to-pdf",
        files=_img_payload([("a.jpg", b"definitely not an image", "image/jpeg")]),
        data={"options": "{}"},
    )
    job_id = resp.json()["job_id"]
    with pytest.raises(Exception):  # noqa: B017
        await run_job(
            slug="jpg-to-pdf", job_id=job_id, storage=storage, session_factory=session_factory
        )
    got = await client.get(f"/api/v1/jobs/{job_id}")
    assert got.json()["status"] == "failure"
    assert got.json()["error"]["code"] == "INVALID_PDF"


async def test_rejects_non_image_mime(client: AsyncClient, mocker: Any) -> None:
    mocker.patch("api.tasks.documents.base.run_pdf_tool.delay")
    resp = await client.post(
        "/api/v1/tools/jpg-to-pdf",
        files=_img_payload([("a.pdf", make_image("JPEG"), "application/pdf")]),
        data={"options": "{}"},
    )
    # application/pdf не входит в ALLOWED_IMAGE_TYPES → 400 на этапе приёма.
    assert resp.status_code == 400
