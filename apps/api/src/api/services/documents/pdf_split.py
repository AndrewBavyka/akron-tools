import io
import zipfile
from typing import Any

from pypdf import PdfReader, PdfWriter

from ...schemas.documents import PdfSplitOptions, SplitMode
from .base import PdfToolService
from .exceptions import InvalidPdfError
from .pdf_utils import parse_page_ranges, read_pdf


class PdfSplitService(PdfToolService[PdfSplitOptions, bytes]):
    """Разделяет PDF на несколько файлов; результат — ZIP-архив."""

    tool_slug = "pdf-split"
    result_content_type = "application/zip"
    result_extension = "zip"

    def _load_options(self, raw: dict[str, Any]) -> PdfSplitOptions:
        return PdfSplitOptions.model_validate(raw)

    def _dump_options(self, options: PdfSplitOptions) -> dict[str, Any]:
        return options.model_dump(mode="json")

    async def _process(self, files: list[bytes], options: PdfSplitOptions) -> bytes:
        reader = read_pdf(files[0])
        total = len(reader.pages)
        parts = self._split_pages(reader, total, options)

        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
            for name, page_indexes in parts:
                writer = PdfWriter()
                for idx in page_indexes:
                    writer.add_page(reader.pages[idx])
                part = io.BytesIO()
                writer.write(part)
                archive.writestr(name, part.getvalue())
        return buffer.getvalue()

    def _split_pages(
        self, reader: PdfReader, total: int, options: PdfSplitOptions
    ) -> list[tuple[str, list[int]]]:
        """Возвращает [(имя_файла, 0-based индексы страниц), ...] по режиму."""
        if options.mode == SplitMode.EVERY_PAGE:
            return [(f"page-{i + 1}.pdf", [i]) for i in range(total)]

        if options.mode == SplitMode.EVERY_N_PAGES:
            size = options.chunk_size or 1
            chunks: list[tuple[str, list[int]]] = []
            for start in range(0, total, size):
                idxs = list(range(start, min(start + size, total)))
                chunks.append((f"pages-{idxs[0] + 1}-{idxs[-1] + 1}.pdf", idxs))
            return chunks

        if options.mode == SplitMode.ODD_EVEN:
            odd = [i for i in range(total) if i % 2 == 0]  # 1-based нечётные
            even = [i for i in range(total) if i % 2 == 1]  # 1-based чётные
            result: list[tuple[str, list[int]]] = []
            if odd:
                result.append(("odd.pdf", odd))
            if even:
                result.append(("even.pdf", even))
            return result

        # BY_RANGES
        ranges = parse_page_ranges(options.ranges_text or "")
        parts: list[tuple[str, list[int]]] = []
        for start, end in ranges:
            if start > total or end > total:
                raise InvalidPdfError(f"Диапазон {start}-{end} вне документа ({total} страниц)")
            idxs = list(range(start - 1, end))  # 1-based → 0-based
            parts.append((f"pages-{start}-{end}.pdf", idxs))
        return parts
