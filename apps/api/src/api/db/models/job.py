import enum
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, String, func
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from ..base import Base


class JobStatusEnum(enum.StrEnum):
    pending = "pending"
    running = "running"
    success = "success"
    failure = "failure"


class JobStatus(Base):
    """Трекинг статуса фоновой задачи."""

    __tablename__ = "job_status"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    type: Mapped[str] = mapped_column(String(64))
    status: Mapped[JobStatusEnum] = mapped_column(
        SAEnum(JobStatusEnum, name="job_status_enum"),
        default=JobStatusEnum.pending,
    )
    user_id: Mapped[UUID | None] = mapped_column(ForeignKey("users.id"), default=None)
    input_keys: Mapped[list[str]] = mapped_column(JSONB, default=list)
    # Параметры инструмента (например, опции PDF-операции). Хранятся вместе с job, чтобы
    # были видны в БД и переживали retry/дебаг.
    options: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, server_default="{}")
    result_key: Mapped[str | None] = mapped_column(String(512), default=None)
    # Метрики результата (например, размеры/процент сжатия). Опционально, для UI.
    result_meta: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict, server_default="{}")
    error: Mapped[dict[str, Any] | None] = mapped_column(JSONB, default=None)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), default=None)
