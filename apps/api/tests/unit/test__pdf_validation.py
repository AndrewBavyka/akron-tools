import io

import pikepdf
import pypdf
import pytest
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from api.services.documents.exceptions import (
    CorruptedPdfError,
    EncryptedPdfError,
    InvalidPdfError,
    PdfTooLargeError,
    TooManyPagesError,
)
from api.services.documents.limits import PdfLimits
from api.services.documents.pdf_validation import validate_pdf_file


def make_pdf(pages: int = 1) -> bytes:
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    for i in range(pages):
        c.drawString(72, 800, f"page {i}")
        c.showPage()
    c.save()
    return buf.getvalue()


def make_encrypted_pdf() -> bytes:
    pdf = pikepdf.open(io.BytesIO(make_pdf(1)))
    out = io.BytesIO()
    pdf.save(out, encryption=pikepdf.Encryption(owner="o", user="u", R=4))
    return out.getvalue()


def test_valid_pdf_returns_metadata() -> None:
    meta = validate_pdf_file(make_pdf(3), PdfLimits())
    assert meta.pages == 3
    assert meta.encrypted is False
    assert meta.size_bytes > 0


def test_oversize_rejected() -> None:
    limits = PdfLimits(max_file_size_mb=0)  # 0 МБ → любой непустой файл велик
    with pytest.raises(PdfTooLargeError):
        validate_pdf_file(make_pdf(1), limits)


def test_not_a_pdf_rejected() -> None:
    with pytest.raises(InvalidPdfError):
        validate_pdf_file(b"just some text, not a pdf", PdfLimits())


def test_corrupted_pdf_rejected() -> None:
    # Сигнатура есть, но содержимое битое.
    with pytest.raises(CorruptedPdfError):
        validate_pdf_file(b"%PDF-1.4 broken stream", PdfLimits())


def test_too_many_pages_rejected() -> None:
    limits = PdfLimits(max_pages_per_file=2)
    with pytest.raises(TooManyPagesError):
        validate_pdf_file(make_pdf(5), limits)


def test_encrypted_rejected_by_default() -> None:
    with pytest.raises(EncryptedPdfError):
        validate_pdf_file(make_encrypted_pdf(), PdfLimits())


def test_encrypted_allowed_when_flag_set() -> None:
    meta = validate_pdf_file(make_encrypted_pdf(), PdfLimits(), allow_encrypted=True)
    assert meta.encrypted is True


def test_pypdf_sees_pages_on_helper_pdf() -> None:
    # Гарантия, что генератор реально даёт валидный многостраничный PDF.
    reader = pypdf.PdfReader(io.BytesIO(make_pdf(2)))
    assert len(reader.pages) == 2
