from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from ...storage.base import FileStorage
from .base import PdfToolService
from .exceptions import PdfError

# Реестр PDF-инструментов: slug → класс сервиса. Заполняется по мере добавления
# инструментов (см. docs/architecture/adding-a-pdf-tool.md). Сейчас пуст — рабочих
# инструментов в задаче 2.00 нет. Параметры типов у инструментов разные (dict/bytes и т.п.),
# поэтому в реестре используем Any (вариантность сервисов здесь не важна).
PdfToolServiceAny = PdfToolService[Any, Any]
PDF_SERVICES: dict[str, type[PdfToolServiceAny]] = {}


class UnknownPdfToolError(PdfError):
    code = "UNKNOWN_PDF_TOOL"
    status_code = 404


def register_pdf_service(service_cls: type[PdfToolServiceAny]) -> None:
    """Регистрирует сервис по его tool_slug. Дубликат slug → ошибка."""
    slug = service_cls.tool_slug
    if slug in PDF_SERVICES:
        raise ValueError(f"PDF-инструмент уже зарегистрирован: {slug}")
    PDF_SERVICES[slug] = service_cls


def resolve_pdf_service(
    slug: str,
    storage: FileStorage,
    db: AsyncSession,
) -> PdfToolServiceAny:
    """Создаёт инстанс сервиса по slug. Неизвестный slug → UnknownPdfToolError."""
    service_cls = PDF_SERVICES.get(slug)
    if service_cls is None:
        raise UnknownPdfToolError(f"Неизвестный PDF-инструмент: {slug}")
    return service_cls(storage, db)
