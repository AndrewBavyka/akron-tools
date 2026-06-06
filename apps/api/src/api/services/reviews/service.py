from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ...db.models import Review
from ...schemas.reviews import ReviewSummary


class ReviewService:
    """Отзывы/рейтинги инструментов. Один отзыв на (tool_slug, user_id) — апсерт.

    Зависит от AsyncSession (DIP, как ErrorLogService); slug — из динамического реестра,
    поэтому без FK на инструменты.
    """

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_by_tool(self, tool_slug: str) -> list[Review]:
        result = await self._db.scalars(
            select(Review).where(Review.tool_slug == tool_slug).order_by(Review.created_at.desc())
        )
        return list(result)

    async def summary(self, tool_slug: str) -> ReviewSummary:
        reviews = await self.list_by_tool(tool_slug)
        histogram = {str(star): 0 for star in range(1, 6)}
        for review in reviews:
            histogram[str(review.rating)] += 1
        count = len(reviews)
        average = round(sum(r.rating for r in reviews) / count, 2) if count else 0.0
        return ReviewSummary(average=average, count=count, histogram=histogram)

    async def upsert(self, *, tool_slug: str, user_id: UUID, rating: int, text: str) -> Review:
        """Создаёт отзыв или обновляет существующий отзыв этого пользователя."""
        existing = await self._db.scalar(
            select(Review).where(Review.tool_slug == tool_slug, Review.user_id == user_id)
        )
        if existing is not None:
            existing.rating = rating
            existing.text = text
            await self._db.commit()
            await self._db.refresh(existing)
            return existing

        review = Review(id=uuid4(), tool_slug=tool_slug, user_id=user_id, rating=rating, text=text)
        self._db.add(review)
        await self._db.commit()
        await self._db.refresh(review)
        return review

    async def delete(self, *, review_id: UUID, user_id: UUID) -> bool:
        """Удаляет отзыв, если он принадлежит пользователю. True, если удалён."""
        review = await self._db.get(Review, review_id)
        if review is None or review.user_id != user_id:
            return False
        await self._db.delete(review)
        await self._db.commit()
        return True
