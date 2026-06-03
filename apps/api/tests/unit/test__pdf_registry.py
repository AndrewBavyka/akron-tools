from typing import Any
from unittest.mock import MagicMock

import pytest

from api.services.documents.base import PdfToolService
from api.services.documents.limits import PdfLimits
from api.services.documents.registry import (
    PDF_SERVICES,
    UnknownPdfToolError,
    register_pdf_service,
    resolve_pdf_service,
)
from api.storage.inmemory import InMemoryStorage


class _DummyTool(PdfToolService[dict[str, Any], bytes]):
    tool_slug = "_test-dummy"
    limits = PdfLimits()

    def _load_options(self, raw: dict[str, Any]) -> dict[str, Any]:
        return raw

    async def _process(self, files: list[bytes], options: dict[str, Any]) -> bytes:
        return b"%PDF-1.4"


@pytest.fixture(autouse=True)
def _clean_registry() -> Any:
    saved = dict(PDF_SERVICES)
    PDF_SERVICES.clear()
    yield
    PDF_SERVICES.clear()
    PDF_SERVICES.update(saved)


def test_register_and_resolve() -> None:
    register_pdf_service(_DummyTool)
    service = resolve_pdf_service("_test-dummy", InMemoryStorage(), MagicMock())
    assert isinstance(service, _DummyTool)


def test_duplicate_registration_fails() -> None:
    register_pdf_service(_DummyTool)
    with pytest.raises(ValueError, match="уже зарегистрирован"):
        register_pdf_service(_DummyTool)


def test_unknown_slug_raises() -> None:
    with pytest.raises(UnknownPdfToolError):
        resolve_pdf_service("nope", InMemoryStorage(), MagicMock())


def test_registry_empty_by_default() -> None:
    # В задаче 2.00 рабочих инструментов нет — реестр пуст до регистрации.
    assert PDF_SERVICES == {}


def test_run_pdf_tool_resolves_and_executes(mocker: Any) -> None:
    # run_pdf_tool (sync Celery body) должен дёрнуть _run(slug, job_id) через asyncio.run.
    from api.tasks.documents import base as task_base

    register_pdf_service(_DummyTool)
    executed: dict[str, Any] = {}

    async def fake_run(tool_slug: str, job_id: str) -> None:
        executed["slug"] = tool_slug
        executed["job_id"] = job_id

    mocker.patch.object(task_base, "_run", side_effect=fake_run)
    # Вызываем тело задачи напрямую (минуя брокер). asyncio.run внутри отработает реально.
    result = task_base.run_pdf_tool.run("_test-dummy", "00000000-0000-0000-0000-0000000000aa")
    assert result["tool_slug"] == "_test-dummy"
    assert executed["slug"] == "_test-dummy"
