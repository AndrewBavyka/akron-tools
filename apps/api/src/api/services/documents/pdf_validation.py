from dataclasses import dataclass

from .exceptions import (
    EncryptedPdfError,
    InvalidPdfError,
    PdfTooLargeError,
    TooManyPagesError,
)
from .limits import PdfLimits
from .pdf_utils import PDF_MAGIC, pages_count, read_pdf


@dataclass(frozen=True)
class PdfMetadata:
    """Метаданные провалидированного PDF."""

    pages: int
    encrypted: bool
    size_bytes: int


def validate_pdf_file(
    data: bytes,
    limits: PdfLimits,
    *,
    allow_encrypted: bool = False,
) -> PdfMetadata:
    """Проверяет размер, magic-байты, число страниц и шифрование PDF.

    Возвращает метаданные либо бросает типизированную PdfError.
    ``allow_encrypted`` — для будущего unlock-инструмента (по умолчанию encrypted блокирует).
    """
    if len(data) > limits.max_file_size_mb * 1024 * 1024:
        raise PdfTooLargeError(f"Файл превышает {limits.max_file_size_mb} МБ")

    if not data.startswith(PDF_MAGIC):
        raise InvalidPdfError("Файл не является PDF (нет сигнатуры %PDF-)")

    reader = read_pdf(data)  # битый → CorruptedPdfError

    encrypted = reader.is_encrypted
    if encrypted and not allow_encrypted:
        raise EncryptedPdfError("PDF зашифрован — операция недоступна")

    # У зашифрованного PDF страницы без пароля не читаются — счёт пропускаем (pages=0).
    if encrypted:
        return PdfMetadata(pages=0, encrypted=True, size_bytes=len(data))

    pages = pages_count(reader)
    if pages > limits.max_pages_per_file:
        raise TooManyPagesError(f"В файле {pages} страниц, максимум {limits.max_pages_per_file}")

    return PdfMetadata(pages=pages, encrypted=encrypted, size_bytes=len(data))
