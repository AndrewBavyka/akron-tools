"""Общие хелперы pypdf для PDF-инструментов (KISS — только нужное базе/валидации)."""

import io

from pypdf import PdfReader
from pypdf.errors import PdfReadError

from .exceptions import CorruptedPdfError

PDF_MAGIC = b"%PDF-"


def read_pdf(data: bytes) -> PdfReader:
    """Открывает PDF из байтов. Битый файл → CorruptedPdfError."""
    try:
        return PdfReader(io.BytesIO(data))
    except PdfReadError as exc:
        raise CorruptedPdfError(f"Не удалось прочитать PDF: {exc}") from exc


def pages_count(reader: PdfReader) -> int:
    """Число страниц. Битая структура → CorruptedPdfError."""
    try:
        return len(reader.pages)
    except PdfReadError as exc:
        raise CorruptedPdfError(f"Не удалось определить число страниц: {exc}") from exc


def parse_page_ranges(text: str) -> list[tuple[int, int]]:
    """Парсит диапазоны страниц (1-based) вида ``"1-3,5,7-10"`` → ``[(1,3),(5,5),(7,10)]``.

    Бросает ValueError на некорректном вводе: нечисловые токены, start > end, нулевые/
    отрицательные номера. Валидация против числа страниц — на стороне вызывающего.
    """
    result: list[tuple[int, int]] = []
    for raw in text.split(","):
        token = raw.strip()
        if not token:
            continue
        if "-" in token:
            start_s, _, end_s = token.partition("-")
            start_s, end_s = start_s.strip(), end_s.strip()
            if not start_s.isdigit() or not end_s.isdigit():
                raise ValueError(f"Некорректный диапазон: {token!r}")
            start, end = int(start_s), int(end_s)
        else:
            if not token.isdigit():
                raise ValueError(f"Некорректный номер страницы: {token!r}")
            start = end = int(token)
        if start < 1 or end < 1:
            raise ValueError(f"Номера страниц начинаются с 1: {token!r}")
        if start > end:
            raise ValueError(f"Начало диапазона больше конца: {token!r}")
        result.append((start, end))
    if not result:
        raise ValueError("Пустой список диапазонов")
    return result
