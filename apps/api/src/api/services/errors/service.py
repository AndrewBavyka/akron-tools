from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from ...db.models import ErrorLog
from .fingerprint import compute_fingerprint


class ErrorLogService:
    """Логирует ошибки с группировкой по fingerprint (upsert)."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def log_error(
        self,
        *,
        source: str,
        level: str,
        message: str,
        stack: str | None = None,
        context: dict[str, object] | None = None,
    ) -> str:
        """Пишет ошибку. Если такой fingerprint уже есть — count++ и last_seen=now.

        Возвращает fingerprint. Реализовано как select-then-update/insert (без
        PG-специфичного ON CONFLICT) — переносимо и достаточно для нашего объёма.
        """
        fingerprint = compute_fingerprint(source, message, stack)

        existing = await self._db.scalar(
            update(ErrorLog)
            .where(ErrorLog.fingerprint == fingerprint)
            .values(count=ErrorLog.count + 1, last_seen=datetime.now(UTC))
            .returning(ErrorLog.id)
        )
        if existing is None:
            self._db.add(
                ErrorLog(
                    id=uuid4(),
                    fingerprint=fingerprint,
                    source=source,
                    level=level,
                    message=message,
                    stack=stack,
                    context_=context or {},
                )
            )
        await self._db.commit()
        return fingerprint

    async def count_for(self, fingerprint: str) -> int:
        """Текущий count для fingerprint (0, если нет). Удобно в тестах."""
        result = await self._db.scalar(
            select(func.coalesce(ErrorLog.count, 0)).where(ErrorLog.fingerprint == fingerprint)
        )
        return int(result or 0)
