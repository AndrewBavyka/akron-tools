from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import DateTime, Index, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from ..base import Base


class ErrorLog(Base):
    """Сгруппированная по fingerprint ошибка (frontend / backend / celery).

    Одинаковые ошибки схлопываются по ``fingerprint`` (UNIQUE): повтор увеличивает
    ``count`` и обновляет ``last_seen`` вместо вставки новой строки.
    """

    __tablename__ = "error_logs"
    __table_args__ = (
        Index(
            "idx_error_logs_unresolved",
            "last_seen",
            postgresql_where="resolved_at IS NULL",
        ),
        Index("idx_error_logs_source", "source", "last_seen"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    fingerprint: Mapped[str] = mapped_column(String(64), unique=True)
    source: Mapped[str] = mapped_column(String(16))  # frontend | backend | celery
    level: Mapped[str] = mapped_column(String(16))  # error | critical
    message: Mapped[str] = mapped_column(Text)
    stack: Mapped[str | None] = mapped_column(Text, default=None)
    # Колонка "context"; атрибут context_ (на всякий случай не конфликтуем с возможными хелперами).
    context_: Mapped[dict[str, Any]] = mapped_column("context", JSONB, default=dict)
    count: Mapped[int] = mapped_column(Integer, default=1, server_default="1")
    first_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
    resolved_by: Mapped[UUID | None] = mapped_column(default=None)
