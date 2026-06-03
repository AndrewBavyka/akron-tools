import io
from typing import Any

from pypdf import PdfWriter

from ...schemas.documents import PdfMergeOptions
from .base import PdfToolService
from .exceptions import TooManyFilesError
from .pdf_utils import read_pdf


class PdfMergeService(PdfToolService[PdfMergeOptions, bytes]):
    """Склеивает N PDF в один; порядок страниц = порядку входных файлов."""

    tool_slug = "pdf-merge"

    def _load_options(self, raw: dict[str, Any]) -> PdfMergeOptions:
        return PdfMergeOptions.model_validate(raw)

    def _dump_options(self, options: PdfMergeOptions) -> dict[str, Any]:
        return options.model_dump(mode="json")

    def _validate_specific(self, files: list[bytes], options: PdfMergeOptions) -> None:
        if len(files) < 2:
            raise TooManyFilesError("Для объединения нужно минимум 2 файла")

    async def _process(self, files: list[bytes], options: PdfMergeOptions) -> bytes:
        writer = PdfWriter()
        for data in files:
            reader = read_pdf(data)
            if options.keep_bookmarks:
                # append переносит и закладки/структуру с корректным смещением.
                writer.append(reader)
            else:
                for page in reader.pages:
                    writer.add_page(page)

        out = io.BytesIO()
        writer.write(out)
        return out.getvalue()
