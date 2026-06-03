"""Логирование падений Celery-задач в error_logs (source='celery').

Подключается через ``include`` в celery_app, чтобы сигнал зарегистрировался в воркере.
"""

import asyncio
from typing import Any

from celery.signals import task_failure

from ..db.session import session_scope
from ..logging import get_logger
from ..services.errors import ErrorLogService

logger = get_logger("api.tasks.error_handler")


async def _persist(task_name: str, task_id: str, exception: BaseException, stack: str) -> None:
    # session_scope: одноразовый engine на текущий event loop (Celery — свой loop на задачу).
    async with session_scope() as session:
        await ErrorLogService(session).log_error(
            source="celery",
            level="error",
            message=f"{type(exception).__name__}: {exception}",
            stack=stack,
            context={"task": task_name, "task_id": task_id},
        )


@task_failure.connect  # type: ignore[untyped-decorator]  # Celery-сигналы без аннотаций
def handle_task_failure(
    sender: Any = None,
    task_id: str | None = None,
    exception: BaseException | None = None,
    traceback: Any = None,  # noqa: ARG001 — часть сигнатуры сигнала Celery
    einfo: Any = None,
    **_: Any,
) -> None:
    if exception is None:
        return
    task_name = getattr(sender, "name", "unknown")
    stack = str(einfo) if einfo is not None else ""
    try:
        asyncio.run(_persist(task_name, task_id or "unknown", exception, stack))
    except Exception as log_exc:  # pragma: no cover - логирование не должно ронять воркер
        logger.warning("celery.error_persist_failed", error=str(log_exc))
