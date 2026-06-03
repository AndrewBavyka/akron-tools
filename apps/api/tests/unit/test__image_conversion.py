import io
import zipfile
from unittest.mock import MagicMock

import pytest
from pypdf import PdfReader
from reportlab.lib.pagesizes import A4

from api.schemas.documents import (
    JpgToPdfOptions,
    PageOrientation,
    PageSize,
    PdfToJpgMode,
    PdfToJpgOptions,
)
from api.services.documents.exceptions import InvalidPdfError, PdfProcessingError
from api.services.documents.jpg_to_pdf import JpgToPdfService
from api.services.documents.pdf_to_jpg import PdfToJpgService
from tests.fixtures.pdfs.generate_pdfs import make_heic, make_image, make_pdf


def _jpg_service() -> JpgToPdfService:
    return JpgToPdfService(MagicMock(), MagicMock())


def _pdf_service() -> PdfToJpgService:
    return PdfToJpgService(MagicMock(), MagicMock())


# --- jpg → pdf -----------------------------------------------------------


async def test_single_jpg_to_one_page_pdf() -> None:
    out, meta = await _jpg_service()._process([make_image("JPEG")], JpgToPdfOptions())
    assert out.startswith(b"%PDF-")
    assert meta.pages_count == 1
    assert len(PdfReader(io.BytesIO(out)).pages) == 1


async def test_multiple_formats_to_pdf() -> None:
    files = [
        make_image("JPEG"),
        make_image("PNG"),
        make_image("WEBP"),
        make_image("BMP"),
        make_image("TIFF"),
    ]
    out, meta = await _jpg_service()._process(files, JpgToPdfOptions())
    assert meta.pages_count == 5
    assert len(PdfReader(io.BytesIO(out)).pages) == 5


async def test_heic_is_converted() -> None:
    out, meta = await _jpg_service()._process([make_heic()], JpgToPdfOptions())
    assert meta.pages_count == 1
    assert out.startswith(b"%PDF-")


async def test_rgba_png_composited_on_white() -> None:
    # RGBA с альфой — не должно падать, конвертируется (накладывается на белый).
    out, _ = await _jpg_service()._process(
        [make_image("PNG", mode="RGBA")], JpgToPdfOptions(page_size=PageSize.A4)
    )
    assert out.startswith(b"%PDF-")


async def test_a4_page_size_applied() -> None:
    out, _ = await _jpg_service()._process(
        [make_image("JPEG", size=(100, 140))],
        JpgToPdfOptions(page_size=PageSize.A4, orientation=PageOrientation.PORTRAIT),
    )
    page = PdfReader(io.BytesIO(out)).pages[0]
    # A4 portrait: ~595 x ~842 pt (с допуском).
    assert abs(float(page.mediabox.width) - A4[0]) < 2
    assert abs(float(page.mediabox.height) - A4[1]) < 2


async def test_invalid_image_raises() -> None:
    with pytest.raises(InvalidPdfError):
        await _jpg_service()._process([b"not an image at all"], JpgToPdfOptions())


def test_jpg_validate_skips_pdf_check() -> None:
    # _validate не должен требовать PDF — картинки проходят count/size валидацию.
    service = _jpg_service()
    service._validate([make_image("PNG")], JpgToPdfOptions())  # не бросает


# --- pdf → jpg -----------------------------------------------------------


def test_pdf_to_jpg_validate_page_range() -> None:
    service = _pdf_service()
    with pytest.raises(InvalidPdfError):
        service._validate_specific([make_pdf(3)], PdfToJpgOptions(page_range=[0, 1]))


async def test_pdf_to_jpg_without_poppler_raises_clear_error(monkeypatch: object) -> None:
    # Эмулируем отсутствие poppler → понятная PdfProcessingError, не падение.
    import api.services.documents.pdf_to_jpg as mod

    monkeypatch.setattr(mod.shutil, "which", lambda _name: None)  # type: ignore[attr-defined]
    service = _pdf_service()
    with pytest.raises(PdfProcessingError, match="poppler"):
        await service._process([make_pdf(2)], PdfToJpgOptions())


def test_stack_vertically_height_is_sum() -> None:
    from PIL import Image

    service = _pdf_service()
    imgs = [Image.new("RGB", (100, 50)), Image.new("RGB", (80, 30))]
    data = service._stack_vertically(imgs, quality=85)
    stacked = Image.open(io.BytesIO(data))
    assert stacked.height == 80  # 50 + 30
    assert stacked.width == 100  # max


def test_pack_zip_one_entry_per_image() -> None:
    from PIL import Image

    service = _pdf_service()
    imgs = [Image.new("RGB", (40, 40)) for _ in range(3)]
    data = service._pack_zip(imgs, quality=85)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        assert len(z.namelist()) == 3
        assert all(n.endswith(".jpg") for n in z.namelist())


def test_pdf_to_jpg_mode_enum_roundtrip() -> None:
    assert PdfToJpgOptions(mode="single_long").mode == PdfToJpgMode.SINGLE_LONG
