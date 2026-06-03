import io
from typing import Any

from pypdf import PdfWriter

from ...schemas.documents import PdfRotateOptions
from .base import PdfToolService
from .exceptions import InvalidPdfError
from .pdf_utils import pages_count, read_pdf


class PdfRotateService(PdfToolService[PdfRotateOptions, bytes]):
    """Поворачивает все или указанные страницы PDF на 90/180/270°."""

    tool_slug = "pdf-rotate"

    def _load_options(self, raw: dict[str, Any]) -> PdfRotateOptions:
        return PdfRotateOptions.model_validate(raw)

    def _dump_options(self, options: PdfRotateOptions) -> dict[str, Any]:
        return options.model_dump(mode="json")

    def _validate_specific(self, files: list[bytes], options: PdfRotateOptions) -> None:
        if options.pages is None:
            return
        total = pages_count(read_pdf(files[0]))
        for page in options.pages:
            if page < 1 or page > total:
                raise InvalidPdfError(f"Страница {page} вне документа ({total} страниц)")

    async def _process(self, files: list[bytes], options: PdfRotateOptions) -> bytes:
        reader = read_pdf(files[0])
        target = set(options.pages) if options.pages is not None else None  # 1-based

        writer = PdfWriter()
        for index, page in enumerate(reader.pages):
            if target is None or (index + 1) in target:
                page.rotate(int(options.angle))
            writer.add_page(page)

        out = io.BytesIO()
        writer.write(out)
        return out.getvalue()
