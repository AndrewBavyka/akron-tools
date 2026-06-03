"""Генераторы тестовых PDF (in-memory) для интеграционных тестов PDF-инструментов.

Бинарники не коммитим — PDF собираются на лету через reportlab/pikepdf. Это и есть
«генератор», о котором просит ТЗ: единая точка, легко перегенерить.

Запуск как скрипт (опционально) сохранит образцы в эту папку:
    uv run python -m tests.fixtures.pdfs.generate_pdfs
"""

import io

import pikepdf
from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas


def make_pdf(pages: int = 1) -> bytes:
    """Простой многостраничный PDF с текстом «page N» на каждой странице."""
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    for i in range(pages):
        c.drawString(72, 800, f"page {i + 1}")
        c.showPage()
    c.save()
    return buf.getvalue()


def make_image_pdf(side: int = 1200) -> bytes:
    """PDF с большой встроенной картинкой — реально пережимается (для тестов сжатия)."""
    img = Image.new("RGB", (side, side))
    px = img.load()
    if px is not None:
        for y in range(side):
            for x in range(side):
                px[x, y] = ((x * y) % 256, (x + y) % 256, (x * 2) % 256)

    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.drawImage(ImageReader(img), 0, 0, width=595, height=842)
    c.showPage()
    c.save()
    return buf.getvalue()


def make_encrypted_pdf(pages: int = 1) -> bytes:
    """Зашифрованный PDF (для негативных тестов)."""
    src = pikepdf.open(io.BytesIO(make_pdf(pages)))
    out = io.BytesIO()
    src.save(out, encryption=pikepdf.Encryption(owner="owner", user="user", R=4))
    return out.getvalue()


def make_corrupted_pdf() -> bytes:
    """Файл с PDF-сигнатурой, но битым содержимым."""
    return b"%PDF-1.4 this is not a valid pdf body"


def make_image(fmt: str = "JPEG", size: tuple[int, int] = (120, 80), mode: str = "RGB") -> bytes:
    """Тестовое изображение в нужном формате (JPEG/PNG/WEBP/BMP/TIFF/HEIF)."""
    color: tuple[int, ...] = (30, 60, 90, 128) if mode == "RGBA" else (30, 60, 90)
    img = Image.new(mode, size, color)
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return buf.getvalue()


def make_heic(size: tuple[int, int] = (120, 80)) -> bytes:
    """HEIC/HEIF-изображение (как с iPhone)."""
    import pillow_heif

    pillow_heif.register_heif_opener()
    img = Image.new("RGB", size, (90, 60, 30))
    buf = io.BytesIO()
    img.save(buf, format="HEIF")
    return buf.getvalue()


# Каталог образцов: имя → генератор. Используется тестами и (опц.) скриптом сохранения.
SAMPLES: dict[str, bytes] = {}


def _samples() -> dict[str, bytes]:
    return {
        "single-page.pdf": make_pdf(1),
        "multi-page-5.pdf": make_pdf(5),
        "multi-page-20.pdf": make_pdf(20),
        "encrypted.pdf": make_encrypted_pdf(1),
        "corrupted.pdf": make_corrupted_pdf(),
    }


if __name__ == "__main__":  # pragma: no cover
    import pathlib

    here = pathlib.Path(__file__).parent
    for name, data in _samples().items():
        (here / name).write_bytes(data)
        print(f"wrote {name} ({len(data)} bytes)")
