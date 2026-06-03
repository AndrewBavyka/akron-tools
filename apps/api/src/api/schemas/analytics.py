from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from ..analytics_events import EventType


class EventMetadata(BaseModel):
    """Метаданные события — ЗАКРЫТАЯ схема (extra="forbid").

    Приватность: трекаем только обезличенное (размеры, типы, длительности, коды ошибок).
    НЕ принимаем имена/содержимое файлов, введённый текст, значения параметров с PII —
    лишние ключи отклоняются валидацией, поэтому случайно «протащить» PII нельзя.
    """

    model_config = ConfigDict(extra="forbid")

    files_count: int | None = None
    total_size_kb: int | None = None
    result_size_kb: int | None = None
    file_type: str | None = Field(default=None, max_length=64)  # MIME/расширение, не имя
    results_count: int | None = None
    error_code: str | None = Field(default=None, max_length=64)
    theme: str | None = Field(default=None, max_length=16)
    language: str | None = Field(default=None, max_length=8)
    path: str | None = Field(default=None, max_length=256)
    section: str | None = Field(default=None, max_length=32)  # секция главной (favorites/newcomers)
    category: str | None = Field(default=None, max_length=32)  # slug категории


class EventIn(BaseModel):
    """Одно событие из батча с фронта."""

    model_config = ConfigDict(extra="forbid")

    type: EventType
    session_id: UUID
    tool_slug: str | None = Field(default=None, max_length=128)
    duration_ms: int | None = Field(default=None, ge=0)
    success: bool | None = None
    metadata: EventMetadata = Field(default_factory=EventMetadata)
    user_agent: str | None = Field(default=None, max_length=512)
    platform: str | None = Field(default=None, max_length=16)
    timestamp: datetime | None = None


class EventsBatchIn(BaseModel):
    """Батч событий. Максимум 100 за запрос (анти-DoS)."""

    events: list[EventIn] = Field(min_length=1, max_length=100)


class ErrorIn(BaseModel):
    """Ошибка с фронта (или приходящая снаружи). Backend/celery пишут напрямую сервисом."""

    model_config = ConfigDict(extra="forbid")

    source: str = Field(max_length=16)  # frontend | backend | celery
    level: str = Field(default="error", max_length=16)  # error | critical
    message: str
    stack: str | None = None
    context: dict[str, str | int | float | bool | None] = Field(default_factory=dict)


class AcceptedResponse(BaseModel):
    """Ответ приёмных эндпоинтов: приняли в обработку."""

    accepted: int
