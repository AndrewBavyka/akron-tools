from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Protocol
from uuid import UUID


@dataclass(frozen=True, slots=True)
class Event:
    """Внутреннее, уже обогащённое событие (готовое к записи в sink).

    Immutable (frozen) — событие не меняется после создания сервисом.
    """

    id: UUID
    session_id: UUID
    event_type: str
    user_id: UUID | None = None
    tool_slug: str | None = None
    metadata: dict[str, Any] = field(default_factory=dict)
    duration_ms: int | None = None
    success: bool | None = None
    user_agent: str | None = None
    platform: str | None = None
    request_id: UUID | None = None
    created_at: datetime | None = None  # None → server_default now() в БД


class EventSink(Protocol):
    """Куда складываются события (DIP). Реализации: Postgres, in-memory (тесты)."""

    async def write(self, events: list[Event]) -> None: ...
