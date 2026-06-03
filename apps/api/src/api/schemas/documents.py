import enum
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class PdfJobStartResponse(BaseModel):
    """Ответ старта PDF-инструмента: создан job."""

    job_id: UUID
    status: str


class PdfJobResult(BaseModel):
    """Результат завершённого PDF-job (для справки; статус берётся из /jobs/{id})."""

    job_id: UUID
    status: str
    result_url: str | None = None


# --- Merge ---------------------------------------------------------------


class PdfMergeOptions(BaseModel):
    """Опции объединения. Порядок страниц задаётся порядком файлов на входе."""

    keep_bookmarks: bool = True


# --- Split ---------------------------------------------------------------


class SplitMode(enum.StrEnum):
    EVERY_PAGE = "every_page"  # каждая страница → отдельный PDF
    BY_RANGES = "by_ranges"  # пользовательские диапазоны: "1-3,5,7-10"
    EVERY_N_PAGES = "every_n_pages"  # каждые N страниц → PDF
    ODD_EVEN = "odd_even"  # два файла: чётные и нечётные


class PdfSplitOptions(BaseModel):
    mode: SplitMode
    # Для by_ranges фронт шлёт текст вида "1-3,5,7-10"; парсинг/валидация — в сервисе.
    ranges_text: str | None = None
    chunk_size: int | None = Field(default=None, ge=1)

    @model_validator(mode="after")
    def validate_mode_params(self) -> "PdfSplitOptions":
        if self.mode == SplitMode.BY_RANGES and not (self.ranges_text and self.ranges_text.strip()):
            raise ValueError("ranges_text обязателен для режима by_ranges")
        if self.mode == SplitMode.EVERY_N_PAGES and not self.chunk_size:
            raise ValueError("chunk_size обязателен для режима every_n_pages")
        return self


# --- Rotate --------------------------------------------------------------


class RotateAngle(enum.IntEnum):
    DEG_90 = 90
    DEG_180 = 180
    DEG_270 = 270


class PdfRotateOptions(BaseModel):
    angle: RotateAngle
    # None = все страницы; иначе — индексы (1-based).
    pages: list[int] | None = None


# --- Compress ------------------------------------------------------------


class CompressionLevel(enum.StrEnum):
    LOW = "low"  # минимум потери качества
    MEDIUM = "medium"  # сбалансированно (рекомендуемый)
    HIGH = "high"  # агрессивно
    EXTREME = "extreme"  # максимум, через ghostscript /screen


class PdfCompressOptions(BaseModel):
    level: CompressionLevel = CompressionLevel.MEDIUM
    remove_metadata: bool = False  # удалить /Info и /Metadata
    optimize_images: bool = True  # пережать встроенные изображения
    grayscale: bool = False  # в чёрно-белый (агрессивное сжатие)


class PdfCompressResult(BaseModel):
    input_size: int
    output_size: int
    compression_ratio: float  # % уменьшения (0 если не стало меньше)
    already_compressed: bool  # True, если результат не меньше исходника


# --- PDF → JPG -----------------------------------------------------------


class PdfToJpgMode(enum.StrEnum):
    EACH_PAGE = "each_page"  # каждая страница → JPG (результат — ZIP)
    SINGLE_LONG = "single_long"  # все страницы склеены в одно длинное изображение


class PdfToJpgOptions(BaseModel):
    mode: PdfToJpgMode = PdfToJpgMode.EACH_PAGE
    dpi: int = Field(default=150, ge=72, le=600)
    quality: int = Field(default=85, ge=10, le=100)
    page_range: list[int] | None = None  # None = все (1-based)


class PdfToJpgResult(BaseModel):
    pages_count: int
    mode: PdfToJpgMode


# --- JPG → PDF -----------------------------------------------------------


class PageSize(enum.StrEnum):
    A4 = "A4"
    LETTER = "Letter"
    A3 = "A3"
    FIT = "fit"  # размер страницы = размер изображения


class PageOrientation(enum.StrEnum):
    AUTO = "auto"
    PORTRAIT = "portrait"
    LANDSCAPE = "landscape"


class JpgToPdfOptions(BaseModel):
    page_size: PageSize = PageSize.A4
    orientation: PageOrientation = PageOrientation.AUTO
    margin_mm: int = Field(default=10, ge=0, le=50)
    fit_to_page: bool = True


class JpgToPdfResult(BaseModel):
    pages_count: int
