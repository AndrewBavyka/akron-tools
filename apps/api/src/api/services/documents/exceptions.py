"""Типизированные ошибки PDF-операций.

Все наследуют DomainError → маппятся в JSON существующим handler'ом в main.py.
Не добавляем отдельный exception-handler.
"""

from ...exceptions import DomainError


class PdfError(DomainError):
    """Базовая ошибка PDF-операций."""

    code = "PDF_ERROR"
    status_code = 400


class InvalidPdfError(PdfError):
    code = "INVALID_PDF"
    status_code = 400


class InvalidOptionsError(PdfError):
    code = "INVALID_OPTIONS"
    status_code = 422


class PdfTooLargeError(PdfError):
    code = "PDF_TOO_LARGE"
    status_code = 413


class TooManyPagesError(PdfError):
    code = "TOO_MANY_PAGES"
    status_code = 400


class TooManyFilesError(PdfError):
    code = "TOO_MANY_FILES"
    status_code = 400


class EncryptedPdfError(PdfError):
    code = "PDF_ENCRYPTED"
    status_code = 400


class CorruptedPdfError(PdfError):
    code = "PDF_CORRUPTED"
    status_code = 400


class PdfProcessingError(PdfError):
    code = "PDF_PROCESSING_FAILED"
    status_code = 500
