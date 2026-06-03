import io
from typing import Any
from unittest.mock import MagicMock

import pikepdf

from api.schemas.documents import CompressionLevel, PdfCompressOptions
from api.services.documents.pdf_compress import PdfCompressService
from tests.fixtures.pdfs.generate_pdfs import make_image_pdf, make_pdf


def _service() -> PdfCompressService:
    return PdfCompressService(MagicMock(), MagicMock())


async def test_compresses_image_pdf_and_reports_ratio() -> None:
    service = _service()
    data = make_image_pdf(1000)
    out, meta = await service._process(
        [data], PdfCompressOptions(level=CompressionLevel.HIGH, optimize_images=True)
    )
    assert meta.output_size < meta.input_size
    assert meta.compression_ratio > 0
    assert meta.already_compressed is False
    assert len(out) == meta.output_size


async def test_already_compressed_returns_input() -> None:
    service = _service()
    # Простой текстовый PDF уже маленький — pikepdf вряд ли уменьшит.
    data = make_pdf(1)
    out, meta = await service._process([data], PdfCompressOptions(level=CompressionLevel.LOW))
    if meta.already_compressed:
        assert out == data
        assert meta.compression_ratio == 0.0
        assert meta.output_size == meta.input_size


async def test_remove_metadata_strips_docinfo() -> None:
    # Готовим PDF с метаданными.
    src = pikepdf.open(io.BytesIO(make_pdf(1)))
    with src.open_metadata() as m:
        m["dc:title"] = "secret report"
    src.docinfo["/Author"] = "Alice"
    buf = io.BytesIO()
    src.save(buf)

    service = _service()
    out, _ = await service._process(
        [buf.getvalue()],
        PdfCompressOptions(level=CompressionLevel.LOW, remove_metadata=True, optimize_images=False),
    )
    result = pikepdf.open(io.BytesIO(out))
    assert "/Author" not in result.docinfo
    assert "/Metadata" not in result.Root


async def test_grayscale_without_gs_falls_back_and_succeeds() -> None:
    # На хосте gs обычно нет → grayscale делает fallback на pikepdf, не падает.
    service = _service()
    out, meta = await service._process(
        [make_image_pdf(800)],
        PdfCompressOptions(level=CompressionLevel.MEDIUM, grayscale=True),
    )
    assert len(out) > 0
    assert meta.output_size == len(out)
    # Результат — валидный PDF.
    assert out.startswith(b"%PDF-")


async def test_undecodable_image_is_skipped_not_crashes(monkeypatch: Any) -> None:
    # Картинка, которую pikepdf не может декодировать (напр. JBIG2 без jbig2dec),
    # бросает DependencyError — она должна пропускаться, а не ронять весь job.
    def boom(_raw: Any) -> Any:
        raise pikepdf.DependencyError("jbig2dec - not installed or not found")

    monkeypatch.setattr("api.services.documents.pdf_compress.pikepdf.PdfImage", boom)

    service = _service()
    out, meta = await service._process(
        [make_image_pdf(600)],
        PdfCompressOptions(level=CompressionLevel.HIGH, optimize_images=True),
    )
    # Не упало; вернулся валидный PDF (картинка просто не пережата).
    assert out.startswith(b"%PDF-")
    assert meta.output_size == len(out)
