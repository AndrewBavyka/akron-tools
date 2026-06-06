from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ReviewIn(BaseModel):
    """Входной отзыв с фронта. user_id берётся на бэке (не доверяем клиенту)."""

    rating: int = Field(ge=1, le=5)
    text: str = Field(default="", max_length=2000)


class ReviewOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    tool_slug: str
    user_id: UUID
    rating: int
    text: str
    created_at: datetime
    updated_at: datetime


class ReviewSummary(BaseModel):
    """Агрегат рейтинга инструмента для шапки деталки."""

    average: float
    count: int
    # Гистограмма: сколько отзывов на каждую оценку 1..5 (ключи — строки для JSON).
    histogram: dict[str, int]


class ReviewListResponse(BaseModel):
    summary: ReviewSummary
    reviews: list[ReviewOut]
