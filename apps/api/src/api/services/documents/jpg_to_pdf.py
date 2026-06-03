import io
from typing import Any

import pillow_heif
from PIL import Image, UnidentifiedImageError
from reportlab.lib.pagesizes import A3, A4, LETTER, landscape, portrait
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from ...schemas.documents import (
    JpgToPdfOptions,
    JpgToPdfResult,
    PageOrientation,
    PageSize,
)
from .base import PdfToolService
from .exceptions import InvalidPdfError, TooManyFilesError

# Регистрируем HEIF/HEIC-декодер один раз при импорте (iPhone-фото).
pillow_heif.register_heif_opener()

_PAGE_SIZES: dict[PageSize, tuple[float, float]] = {
    PageSize.A4: A4,
    PageSize.LETTER: LETTER,
    PageSize.A3: A3,
}


class JpgToPdfService(PdfToolService[JpgToPdfOptions, tuple[bytes, JpgToPdfResult]]):
    """Упаковка изображений (JPG/PNG/WEBP/HEIC/BMP/TIFF) в PDF.

    Вход — изображения, не PDF, поэтому переопределяем `_validate` (без PDF-проверки).
    """

    tool_slug = "jpg-to-pdf"
    result_content_type = "application/pdf"
    result_extension = "pdf"

    def _load_options(self, raw: dict[str, Any]) -> JpgToPdfOptions:
        return JpgToPdfOptions.model_validate(raw)

    def _dump_options(self, options: JpgToPdfOptions) -> dict[str, Any]:
        return options.model_dump(mode="json")

    def _validate(self, files: list[bytes], options: JpgToPdfOptions) -> None:
        # Только count + размер; PDF-валидацию НЕ делаем (вход — картинки).
        if not files:
            raise InvalidPdfError("Не переданы изображения")
        if len(files) > self.limits.max_files_per_job:
            raise TooManyFilesError(
                f"Файлов {len(files)}, максимум {self.limits.max_files_per_job}"
            )
        total = sum(len(f) for f in files)
        if total > self.limits.max_total_size_mb * 1024 * 1024:
            from .exceptions import PdfTooLargeError

            raise PdfTooLargeError(f"Суммарный размер превышает {self.limits.max_total_size_mb} МБ")

    async def _process(
        self, files: list[bytes], options: JpgToPdfOptions
    ) -> tuple[bytes, JpgToPdfResult]:
        images = [self._load_image(data) for data in files]
        data = self._render_pdf(images, options)
        return data, JpgToPdfResult(pages_count=len(images))

    @staticmethod
    def _load_image(data: bytes) -> Image.Image:
        img: Image.Image
        try:
            img = Image.open(io.BytesIO(data))
            img.load()
        except (UnidentifiedImageError, OSError, ValueError) as exc:
            raise InvalidPdfError(f"Некорректное изображение: {exc}") from exc

        if img.mode in ("RGBA", "LA", "P"):
            # Прозрачность накладываем на белый фон (не отбрасываем альфу).
            rgba = img.convert("RGBA")
            background = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
            img = Image.alpha_composite(background, rgba).convert("RGB")
        elif img.mode != "RGB":
            img = img.convert("RGB")
        return img

    def _render_pdf(self, images: list[Image.Image], options: JpgToPdfOptions) -> bytes:
        # FIT: страница = размер картинки (без полей) → проще через PIL multi-page PDF.
        if options.page_size == PageSize.FIT:
            return self._render_fit(images)

        page_w, page_h = _PAGE_SIZES[options.page_size]
        margin = options.margin_mm * mm
        buf = io.BytesIO()
        pdf = canvas.Canvas(buf)

        for img in images:
            w, h = self._page_dims(page_w, page_h, img, options.orientation)
            pdf.setPageSize((w, h))
            self._draw_image(pdf, img, w, h, margin, options.fit_to_page)
            pdf.showPage()
        pdf.save()
        return buf.getvalue()

    @staticmethod
    def _page_dims(
        page_w: float, page_h: float, img: Image.Image, orientation: PageOrientation
    ) -> tuple[float, float]:
        base = (page_w, page_h)
        if orientation == PageOrientation.LANDSCAPE:
            wide = True
        elif orientation == PageOrientation.PORTRAIT:
            wide = False
        else:  # AUTO: по форме картинки.
            wide = img.width > img.height
        size: tuple[float, float] = landscape(base) if wide else portrait(base)
        return (float(size[0]), float(size[1]))

    @staticmethod
    def _draw_image(
        pdf: canvas.Canvas,
        img: Image.Image,
        page_w: float,
        page_h: float,
        margin: float,
        fit_to_page: bool,
    ) -> None:
        avail_w = page_w - 2 * margin
        avail_h = page_h - 2 * margin
        scale = min(avail_w / img.width, avail_h / img.height)
        if not fit_to_page:
            scale = min(scale, 1.0)  # не увеличиваем сверх оригинала
        draw_w = img.width * scale
        draw_h = img.height * scale
        x = (page_w - draw_w) / 2
        y = (page_h - draw_h) / 2
        pdf.drawImage(ImageReader(img), x, y, width=draw_w, height=draw_h, preserveAspectRatio=True)

    @staticmethod
    def _render_fit(images: list[Image.Image]) -> bytes:
        buf = io.BytesIO()
        images[0].save(
            buf,
            format="PDF",
            save_all=True,
            append_images=images[1:],
            resolution=100.0,
        )
        return buf.getvalue()
