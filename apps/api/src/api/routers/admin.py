from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from ..db.models import User
from ..deps import get_current_user, get_db
from ..services.analytics import AnalyticsReports

# TODO(auth): сейчас доступ через get_current_user (stub). При OIDC — ограничить admin-scope.
router = APIRouter(prefix="/api/v1/admin/reports", tags=["admin"])


def _reports(db: Annotated[AsyncSession, Depends(get_db)]) -> AnalyticsReports:
    return AnalyticsReports(db)


@router.get("/top-tools")
async def top_tools(
    reports: Annotated[AnalyticsReports, Depends(_reports)],
    _user: Annotated[User, Depends(get_current_user)],
    days: int = Query(7, ge=1, le=365),
    limit: int = Query(20, ge=1, le=100),
) -> list[dict[str, Any]]:
    return await reports.top_tools(days=days, limit=limit)


@router.get("/unused-tools")
async def unused_tools(
    reports: Annotated[AnalyticsReports, Depends(_reports)],
    _user: Annotated[User, Depends(get_current_user)],
    slugs: Annotated[list[str], Query()],
    days: int = Query(30, ge=1, le=365),
) -> list[str]:
    return await reports.unused_tools(slugs, days=days)


@router.get("/daily-active-users")
async def daily_active_users(
    reports: Annotated[AnalyticsReports, Depends(_reports)],
    _user: Annotated[User, Depends(get_current_user)],
    days: int = Query(30, ge=1, le=365),
) -> list[dict[str, Any]]:
    return await reports.daily_active_users(days=days)


@router.get("/tool-duration")
async def tool_duration(
    reports: Annotated[AnalyticsReports, Depends(_reports)],
    _user: Annotated[User, Depends(get_current_user)],
    tool_slug: str | None = None,
    days: int = Query(30, ge=1, le=365),
) -> list[dict[str, Any]]:
    return await reports.average_tool_duration(tool_slug=tool_slug, days=days)


@router.get("/top-errors")
async def top_errors(
    reports: Annotated[AnalyticsReports, Depends(_reports)],
    _user: Annotated[User, Depends(get_current_user)],
    days: int = Query(7, ge=1, le=365),
    limit: int = Query(20, ge=1, le=100),
) -> list[dict[str, Any]]:
    return await reports.top_errors(days=days, limit=limit)


@router.get("/platform-distribution")
async def platform_distribution(
    reports: Annotated[AnalyticsReports, Depends(_reports)],
    _user: Annotated[User, Depends(get_current_user)],
    days: int = Query(30, ge=1, le=365),
) -> list[dict[str, Any]]:
    return await reports.platform_distribution(days=days)


__all__ = ["router"]
