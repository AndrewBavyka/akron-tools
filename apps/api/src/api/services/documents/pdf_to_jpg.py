import asyncio
import io
import shutil
import zipfile
from typing import Any

from pdf2image import convert_from_bytes
from pdf2image.exceptions import PDFInfoNotInstalledError, PopplerNotInstalledError
from PIL import Image

from ...schemas.documents import PdfToJpgMode, PdfToJpgOptions, PdfToJpgResult
from .base import PdfToolService
from .exceptions import InvalidPdfError, PdfProcessingError


class PdfToJpgService(PdfToolService[PdfToJpgOptions, tuple[bytes, PdfToJpgResult]]):
    """Растеризация PDF в JPG: ZIP постранично или одно длинное изображение."""

    tool_slug = "pdf-to-jpg"
    # Результат — ZIP (each_page) или JPG (single_long); выставляем в _process.
    result_content_type = "application/zip"
    result_extension = "zip"

    def _load_options(self, raw: dict[str, Any]) -> PdfToJpgOptions:
        return PdfToJpgOptions.model_validate(raw)

    def _dump_options(self, options: PdfToJpgOptions) -> dict[str, Any]:
        return options.model_dump(mode="json")

    def _validate_specific(self, files: list[bytes], options: PdfToJpgOptions) -> None:
        if options.page_range is not None and any(p < 1 for p in options.page_range):
            raise InvalidPdfError("Номера страниц начинаются с 1")

    async def _process(
        self, files: list[bytes], options: PdfToJpgOptions
    ) -> tuple[bytes, PdfToJpgResult]:
        images = await asyncio.to_thread(self._rasterize, files[0], options)

        if options.page_range is not None:
            # convert_from_bytes отдаёт сплошной диапазон [min..max]; оставляем точные страницы.
            wanted = {p - min(options.page_range) for p in options.page_range}
            images = [img for i, img in enumerate(images) if i in wanted]

        if not images:
            raise InvalidPdfError("Нет страниц для конвертации")

        if options.mode == PdfToJpgMode.EACH_PAGE:
            self.result_content_type = "application/zip"
            self.result_extension = "zip"
            data = self._pack_zip(images, options.quality)
        else:
            self.result_content_type = "image/jpeg"
            self.result_extension = "jpg"
            data = self._stack_vertically(images, options.quality)

        return data, PdfToJpgResult(pages_count=len(images), mode=options.mode)

    def _rasterize(self, data: bytes, options: PdfToJpgOptions) -> list[Image.Image]:
        if shutil.which("pdftoppm") is None:
            raise PdfProcessingError(
                "Растеризация PDF недоступна: не установлен poppler (pdftoppm)"
            )
        try:
            kwargs: dict[str, Any] = {"dpi": options.dpi, "fmt": "jpeg"}
            if options.page_range is not None:
                kwargs["first_page"] = min(options.page_range)
                kwargs["last_page"] = max(options.page_range)
            return list(convert_from_bytes(data, **kwargs))
        except (PDFInfoNotInstalledError, PopplerNotInstalledError) as exc:
            raise PdfProcessingError("Растеризация PDF недоступна: не установлен poppler") from exc

    @staticmethod
    def _encode_jpeg(image: Image.Image, quality: int) -> bytes:
        rgb = image if image.mode == "RGB" else image.convert("RGB")
        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=quality, optimize=True)
        return buf.getvalue()

    def _pack_zip(self, images: list[Image.Image], quality: int) -> bytes:
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
            for i, img in enumerate(images, start=1):
                archive.writestr(f"page-{i}.jpg", self._encode_jpeg(img, quality))
        return buffer.getvalue()

    def _stack_vertically(self, images: list[Image.Image], quality: int) -> bytes:
        rgb = [img if img.mode == "RGB" else img.convert("RGB") for img in images]
        width = max(img.width for img in rgb)
        height = sum(img.height for img in rgb)
        canvas = Image.new("RGB", (width, height), (255, 255, 255))
        offset = 0
        for img in rgb:
            canvas.paste(img, (0, offset))
            offset += img.height
        buf = io.BytesIO()
        canvas.save(buf, format="JPEG", quality=quality, optimize=True)
        return buf.getvalue()
