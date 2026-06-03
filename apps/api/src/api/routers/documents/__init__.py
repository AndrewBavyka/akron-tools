"""Роутеры PDF-инструментов. Каждый — одна строка через `make_pdf_router` (DRY)."""

from fastapi import APIRouter

from ...schemas.documents import (
    JpgToPdfOptions,
    PdfCompressOptions,
    PdfMergeOptions,
    PdfRotateOptions,
    PdfSplitOptions,
    PdfToJpgOptions,
)
from ...services.documents.jpg_to_pdf import JpgToPdfService
from ...services.documents.pdf_compress import PdfCompressService
from ...services.documents.pdf_merge import PdfMergeService
from ...services.documents.pdf_rotate import PdfRotateService
from ...services.documents.pdf_split import PdfSplitService
from ...services.documents.pdf_to_jpg import PdfToJpgService
from ._common import ALLOWED_IMAGE_TYPES, make_pdf_router

pdf_merge_router = make_pdf_router(
    slug="pdf-merge", service_cls=PdfMergeService, options_model=PdfMergeOptions
)
pdf_split_router = make_pdf_router(
    slug="pdf-split", service_cls=PdfSplitService, options_model=PdfSplitOptions
)
pdf_rotate_router = make_pdf_router(
    slug="pdf-rotate", service_cls=PdfRotateService, options_model=PdfRotateOptions
)
pdf_compress_router = make_pdf_router(
    slug="pdf-compress", service_cls=PdfCompressService, options_model=PdfCompressOptions
)
pdf_to_jpg_router = make_pdf_router(
    slug="pdf-to-jpg", service_cls=PdfToJpgService, options_model=PdfToJpgOptions
)
jpg_to_pdf_router = make_pdf_router(
    slug="jpg-to-pdf",
    service_cls=JpgToPdfService,
    options_model=JpgToPdfOptions,
    accept_types=ALLOWED_IMAGE_TYPES,
)

DOCUMENT_ROUTERS: list[APIRouter] = [
    pdf_merge_router,
    pdf_split_router,
    pdf_rotate_router,
    pdf_compress_router,
    pdf_to_jpg_router,
    jpg_to_pdf_router,
]

__all__ = ["DOCUMENT_ROUTERS"]
