from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ...analytics_events import EventType
from ...db.models import ErrorLog, EventLog


class AnalyticsReports:
    """Готовые агрегаты для дашбордов/админки. Только чтение."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    @staticmethod
    def _since(days: int) -> datetime:
        return datetime.now(UTC) - timedelta(days=days)

    async def top_tools(self, days: int = 7, limit: int = 20) -> list[dict[str, Any]]:
        stmt = (
            select(EventLog.tool_slug, func.count().label("count"))
            .where(
                EventLog.event_type == EventType.TOOL_COMPLETED.value,
                EventLog.created_at >= self._since(days),
                EventLog.tool_slug.is_not(None),
            )
            .group_by(EventLog.tool_slug)
            .order_by(func.count().desc())
            .limit(limit)
        )
        rows = (await self._session.execute(stmt)).all()
        return [{"tool_slug": slug, "count": count} for slug, count in rows]

    async def unused_tools(self, known_slugs: list[str], days: int = 30) -> list[str]:
        """Инструменты из реестра, по которым нет событий за период.

        Реестр живёт на фронте, поэтому список slug приходит параметром
        (например, из ``@browserytools/tools-registry`` через admin-вызов).
        """
        stmt = select(EventLog.tool_slug).where(
            EventLog.created_at >= self._since(days),
            EventLog.tool_slug.is_not(None),
        )
        used = {slug for (slug,) in (await self._session.execute(stmt)).all()}
        return [slug for slug in known_slugs if slug not in used]

    async def daily_active_users(self, days: int = 30) -> list[dict[str, Any]]:
        day = func.date(EventLog.created_at)
        stmt = (
            select(day.label("day"), func.count(func.distinct(EventLog.session_id)).label("dau"))
            .where(EventLog.created_at >= self._since(days))
            .group_by(day)
            .order_by(day)
        )
        rows = (await self._session.execute(stmt)).all()
        return [{"day": str(d), "dau": dau} for d, dau in rows]

    async def average_tool_duration(
        self, tool_slug: str | None = None, days: int = 30
    ) -> list[dict[str, Any]]:
        stmt = (
            select(EventLog.tool_slug, func.avg(EventLog.duration_ms).label("avg_ms"))
            .where(
                EventLog.event_type == EventType.TOOL_COMPLETED.value,
                EventLog.duration_ms.is_not(None),
                EventLog.created_at >= self._since(days),
            )
            .group_by(EventLog.tool_slug)
        )
        if tool_slug is not None:
            stmt = stmt.where(EventLog.tool_slug == tool_slug)
        rows = (await self._session.execute(stmt)).all()
        return [
            {"tool_slug": slug, "avg_ms": round(float(avg)) if avg is not None else None}
            for slug, avg in rows
        ]

    async def top_errors(self, days: int = 7, limit: int = 20) -> list[dict[str, Any]]:
        stmt = (
            select(
                ErrorLog.fingerprint,
                ErrorLog.source,
                ErrorLog.message,
                ErrorLog.count,
                ErrorLog.last_seen,
            )
            .where(ErrorLog.resolved_at.is_(None), ErrorLog.last_seen >= self._since(days))
            .order_by(ErrorLog.count.desc())
            .limit(limit)
        )
        rows = (await self._session.execute(stmt)).all()
        return [
            {
                "fingerprint": fp,
                "source": source,
                "message": message,
                "count": count,
                "last_seen": last_seen.isoformat(),
            }
            for fp, source, message, count, last_seen in rows
        ]

    async def platform_distribution(self, days: int = 30) -> list[dict[str, Any]]:
        stmt = (
            select(EventLog.platform, func.count().label("count"))
            .where(EventLog.created_at >= self._since(days))
            .group_by(EventLog.platform)
            .order_by(func.count().desc())
        )
        rows = (await self._session.execute(stmt)).all()
        return [{"platform": platform, "count": count} for platform, count in rows]
