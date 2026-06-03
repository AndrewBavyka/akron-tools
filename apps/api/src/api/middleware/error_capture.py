import traceback
from collections.abc import Awaitable, Callable

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from ..db.session import SessionLocal
from ..exceptions import DomainError
from ..logging import get_logger
from ..services.errors import ErrorLogService

logger = get_logger("api.error_capture")


class ErrorCaptureMiddleware(BaseHTTPMiddleware):
    """Ловит необработанные исключения и пишет их в error_logs (source='backend').

    Логируем только серверные ошибки: ожидаемые доменные ошибки (4xx) пропускаем.
    После записи пробрасываем исключение дальше — ответ формируют exception_handlers.
    """

    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        try:
            return await call_next(request)
        except DomainError as exc:
            if exc.status_code >= 500:
                await self._log(request, exc)
            raise
        except Exception as exc:
            await self._log(request, exc)
            raise

    async def _log(self, request: Request, exc: Exception) -> None:
        try:
            stack = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
            context = {
                "path": request.url.path,
                "method": request.method,
                "request_id": getattr(request.state, "request_id", None),
            }
            async with SessionLocal() as session:
                await ErrorLogService(session).log_error(
                    source="backend",
                    level="error",
                    message=f"{type(exc).__name__}: {exc}",
                    stack=stack,
                    context=context,
                )
        except Exception as log_exc:  # pragma: no cover - логирование не должно падать
            logger.warning("error_capture.persist_failed", error=str(log_exc))
