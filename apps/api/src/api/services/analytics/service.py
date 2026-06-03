from uuid import UUID, uuid4

from ...schemas.analytics import EventIn
from .base import Event, EventSink


class AnalyticsService:
    """Принимает события с фронта, обогащает контекстом и отдаёт в sink (DIP).

    Зависит от абстракции ``EventSink``, а не от конкретного хранилища — sink
    подменяется в тестах на ``InMemorySink``.
    """

    def __init__(self, sink: EventSink) -> None:
        self._sink = sink

    async def log_events(
        self,
        events: list[EventIn],
        *,
        user_id: UUID | None = None,
        request_id: UUID | None = None,
    ) -> int:
        """Валидирует/обогащает и пишет батч. Возвращает число принятых событий.

        ``user_id`` и ``request_id`` подставляются на бэке (не доверяем фронту).
        """
        enriched = [self._build(e, user_id=user_id, request_id=request_id) for e in events]
        await self._sink.write(enriched)
        return len(enriched)

    @staticmethod
    def _build(event: EventIn, *, user_id: UUID | None, request_id: UUID | None) -> Event:
        return Event(
            id=uuid4(),
            session_id=event.session_id,
            event_type=event.type.value,
            user_id=user_id,
            tool_slug=event.tool_slug,
            metadata=event.metadata.model_dump(exclude_none=True),
            duration_ms=event.duration_ms,
            success=event.success,
            user_agent=event.user_agent,
            platform=event.platform,
            request_id=request_id,
            created_at=event.timestamp,
        )
