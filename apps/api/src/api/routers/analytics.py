from typing import Annotated

from fastapi import APIRouter, Depends, Request, status

from ..db.models import User
from ..deps import get_analytics_service, get_current_user, get_error_log_service
from ..rate_limit import limiter
from ..schemas.analytics import AcceptedResponse, ErrorIn, EventsBatchIn
from ..services.analytics import AnalyticsService
from ..services.errors import ErrorLogService

router = APIRouter(prefix="/api/v1/analytics", tags=["analytics"])


@router.post("/events", status_code=status.HTTP_202_ACCEPTED, response_model=AcceptedResponse)
@limiter.limit("100/minute")
async def ingest_events(
    request: Request,
    payload: EventsBatchIn,
    service: Annotated[AnalyticsService, Depends(get_analytics_service)],
    user: Annotated[User, Depends(get_current_user)],
) -> AcceptedResponse:
    """Принимает батч событий (≤100). user_id берём из текущего пользователя, не из тела."""
    request_id = getattr(request.state, "request_id", None)
    accepted = await service.log_events(
        payload.events,
        user_id=user.id,
        request_id=request_id,
    )
    return AcceptedResponse(accepted=accepted)


@router.post("/errors", status_code=status.HTTP_202_ACCEPTED, response_model=AcceptedResponse)
@limiter.limit("50/minute")
async def ingest_error(
    request: Request,
    payload: ErrorIn,
    service: Annotated[ErrorLogService, Depends(get_error_log_service)],
) -> AcceptedResponse:
    """Принимает ошибку с фронта, группирует по fingerprint (count++ при повторе)."""
    await service.log_error(
        source=payload.source,
        level=payload.level,
        message=payload.message,
        stack=payload.stack,
        context=dict(payload.context),
    )
    return AcceptedResponse(accepted=1)


__all__ = ["router"]
