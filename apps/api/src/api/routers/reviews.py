"""Эндпоинты отзывов/рейтингов инструментов.

  GET    /api/v1/tools/{slug}/reviews        — список + агрегат рейтинга
  POST   /api/v1/tools/{slug}/reviews        — создать/обновить свой отзыв (1 на юзера)
  DELETE /api/v1/tools/{slug}/reviews/{id}   — удалить свой отзыв

user_id берётся из текущего пользователя (get_current_user), не из тела — не доверяем фронту.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status

from ..db.models import User
from ..deps import get_current_user, get_review_service
from ..rate_limit import limiter
from ..schemas.reviews import ReviewIn, ReviewListResponse, ReviewOut
from ..services.reviews import ReviewService

router = APIRouter(prefix="/api/v1/tools", tags=["reviews"])


@router.get("/{slug}/reviews", response_model=ReviewListResponse)
async def list_reviews(
    slug: str,
    service: Annotated[ReviewService, Depends(get_review_service)],
) -> ReviewListResponse:
    summary = await service.summary(slug)
    reviews = await service.list_by_tool(slug)
    return ReviewListResponse(
        summary=summary,
        reviews=[ReviewOut.model_validate(r) for r in reviews],
    )


@router.post("/{slug}/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
@limiter.limit("30/minute")
async def submit_review(
    request: Request,
    slug: str,
    payload: ReviewIn,
    service: Annotated[ReviewService, Depends(get_review_service)],
    user: Annotated[User, Depends(get_current_user)],
) -> ReviewOut:
    review = await service.upsert(
        tool_slug=slug, user_id=user.id, rating=payload.rating, text=payload.text
    )
    return ReviewOut.model_validate(review)


@router.delete("/{slug}/reviews/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_review(
    slug: str,
    review_id: UUID,
    service: Annotated[ReviewService, Depends(get_review_service)],
    user: Annotated[User, Depends(get_current_user)],
) -> None:
    deleted = await service.delete(review_id=review_id, user_id=user.id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="review not found")
