from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from ...db.models import EventLog
from .base import Event


class PostgresEventSink:
    """Пишет события в PostgreSQL пачкой (bulk insert) в отдельной сессии.

    Создаёт собственную сессию из session_factory, чтобы не зависеть от
    request-scoped сессии и спокойно использоваться в фоне.
    """

    def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
        self._session_factory = session_factory

    async def write(self, events: list[Event]) -> None:
        if not events:
            return
        rows = [
            EventLog(
                id=e.id,
                session_id=e.session_id,
                event_type=e.event_type,
                user_id=e.user_id,
                tool_slug=e.tool_slug,
                metadata_=e.metadata,
                duration_ms=e.duration_ms,
                success=e.success,
                user_agent=e.user_agent,
                platform=e.platform,
                request_id=e.request_id,
                **({"created_at": e.created_at} if e.created_at is not None else {}),
            )
            for e in events
        ]
        async with self._session_factory() as session:
            session.add_all(rows)
            await session.commit()


class InMemorySink:
    """Sink для тестов: копит события в списке, без БД."""

    def __init__(self) -> None:
        self.events: list[Event] = []

    async def write(self, events: list[Event]) -> None:
        self.events.extend(events)
