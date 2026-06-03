"""Регистрация рабочих PDF-инструментов в реестре.

Импортируется из пакета `services.documents` (его `__init__`), поэтому регистрация
происходит и в API, и в Celery-воркере (он тянет `services.documents.registry`,
что исполняет `__init__` пакета). idempotent: повторный импорт модуля Python кеширует.
"""

from .jpg_to_pdf import JpgToPdfService
from .pdf_compress import PdfCompressService
from .pdf_merge import PdfMergeService
from .pdf_rotate import PdfRotateService
from .pdf_split import PdfSplitService
from .pdf_to_jpg import PdfToJpgService
from .registry import register_pdf_service

register_pdf_service(PdfMergeService)
register_pdf_service(PdfSplitService)
register_pdf_service(PdfRotateService)
register_pdf_service(PdfCompressService)
register_pdf_service(PdfToJpgService)
register_pdf_service(JpgToPdfService)
