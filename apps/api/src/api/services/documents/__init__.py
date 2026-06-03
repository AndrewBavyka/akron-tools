from .base import PdfToolService
from .exceptions import (
    CorruptedPdfError,
    EncryptedPdfError,
    InvalidPdfError,
    PdfError,
    PdfProcessingError,
    PdfTooLargeError,
    TooManyFilesError,
    TooManyPagesError,
)
from .limits import DEFAULT_LIMITS, PdfLimits
from .pdf_validation import PdfMetadata, validate_pdf_file
from .registry import (
    PDF_SERVICES,
    UnknownPdfToolError,
    register_pdf_service,
    resolve_pdf_service,
)

__all__ = [
    "DEFAULT_LIMITS",
    "PDF_SERVICES",
    "CorruptedPdfError",
    "EncryptedPdfError",
    "InvalidPdfError",
    "PdfError",
    "PdfLimits",
    "PdfMetadata",
    "PdfProcessingError",
    "PdfToolService",
    "PdfTooLargeError",
    "TooManyFilesError",
    "TooManyPagesError",
    "UnknownPdfToolError",
    "register_pdf_service",
    "resolve_pdf_service",
    "validate_pdf_file",
]

# Импорт регистрирует рабочие инструменты (merge/split/rotate) в PDF_SERVICES.
# В конце файла — все базовые символы уже определены, циклов нет.
from . import _register  # noqa: E402,F401
