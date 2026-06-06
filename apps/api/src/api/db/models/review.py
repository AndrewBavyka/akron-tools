from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, Index, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from ..base import Base


class Review(Base):
    """Отзыв пользователя об инструменте (рейтинг 1–5 + текст).

    Один отзыв на пару (tool_slug, user_id) — повторная отправка обновляет существующий
    (апсерт в сервисе). tool_slug — slug инструмента из реестра (embedded/internal),
    без FK: реестр динамический (живёт в файле/контейнерах, не в БД).
    """

    __tablename__ = "reviews"
    __table_args__ = (
        UniqueConstraint("tool_slug", "user_id", name="uq_reviews_tool_user"),
        Index("idx_reviews_tool_created", "tool_slug", "created_at"),
    )

    id: Mapped[UUID] = mapped_column(primary_key=True)
    tool_slug: Mapped[str] = mapped_column(String(128))
    user_id: Mapped[UUID] = mapped_column()
    rating: Mapped[int] = mapped_column(Integer)
    text: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
