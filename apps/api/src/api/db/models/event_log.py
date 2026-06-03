from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Boolean, DateTime, Index, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from ..base import Base


class EventLog(Base):
    """Событие аналитики использования.

    Схема подготовлена под партиционирование по месяцам (составной PK
    ``(id, created_at)``): когда объём вырастет, таблицу можно пересоздать как
    ``PARTITION BY RANGE (created_at)`` без изменения модели (Phase 8). Сейчас —
    обычная таблица: проще для dev/тестов (Base.metadata.create_all).

    ``event_type`` — строка из закрытого списка ``api.analytics_events.EventType``
    (не PG enum, чтобы добавление типа не требовало ALTER TYPE).
    """

    __tablename__ = "event_logs"
    __table_args__ = (
        Index("idx_event_logs_type_created", "event_type", "created_at"),
        Index("idx_event_logs_tool_created", "tool_slug", "created_at"),
        Index("idx_event_logs_session", "session_id"),
        Index("idx_event_logs_user", "user_id", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), primary_key=True, server_default=func.now()
    )
    user_id: Mapped[UUID | None] = mapped_column(default=None)
    session_id: Mapped[UUID] = mapped_column()
    event_type: Mapped[str] = mapped_column(String(64))
    tool_slug: Mapped[str | None] = mapped_column(String(128), default=None)
    # Колонка называется "metadata" в БД; атрибут — metadata_ (metadata зарезервировано в ORM).
    metadata_: Mapped[dict[str, Any]] = mapped_column("metadata", JSONB, default=dict)
    duration_ms: Mapped[int | None] = mapped_column(Integer, default=None)
    success: Mapped[bool | None] = mapped_column(Boolean, default=None)
    user_agent: Mapped[str | None] = mapped_column(Text, default=None)
    platform: Mapped[str | None] = mapped_column(String(16), default=None)
    request_id: Mapped[UUID | None] = mapped_column(default=None)
