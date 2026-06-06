from typing import Annotated, cast
from uuid import UUID

import redis.asyncio as aioredis
from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from .config import Settings, settings
from .db.models import User
from .db.session import SessionLocal, get_db
from .services.analytics import AnalyticsService, PostgresEventSink
from .services.errors import ErrorLogService
from .services.registry import RegistryService
from .services.reviews import ReviewService
from .storage.base import FileStorage

__all__ = [
    "get_analytics_service",
    "get_current_user",
    "get_db",
    "get_error_log_service",
    "get_redis",
    "get_registry_service",
    "get_review_service",
    "get_session_factory",
    "get_settings",
    "get_storage",
]


def get_settings() -> Settings:
    return settings


def get_session_factory() -> async_sessionmaker[AsyncSession]:
    """Фабрика сессий БД. Аналитика пишет в собственной сессии (не request-scoped).

    В тестах переопределяется на фабрику тестового контейнера.
    """
    return SessionLocal


def get_analytics_service(
    session_factory: Annotated[async_sessionmaker[AsyncSession], Depends(get_session_factory)],
) -> AnalyticsService:
    return AnalyticsService(PostgresEventSink(session_factory))


def get_error_log_service(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ErrorLogService:
    return ErrorLogService(db)


def get_review_service(
    db: Annotated[AsyncSession, Depends(get_db)],
) -> ReviewService:
    return ReviewService(db)


def get_redis(request: Request) -> aioredis.Redis:
    """Redis-клиент создаётся в lifespan и живёт в app.state."""
    return cast(aioredis.Redis, request.app.state.redis)


def get_storage(request: Request) -> FileStorage:
    """Хранилище создаётся в lifespan; в тестах подменяется на InMemoryStorage."""
    return cast(FileStorage, request.app.state.storage)


def get_registry_service(request: Request) -> RegistryService:
    """Реестр drop-in инструментов; синглтон создаётся в lifespan (кэш в памяти)."""
    return cast(RegistryService, request.app.state.registry)


_STUB_USER_ID = UUID("00000000-0000-0000-0000-000000000001")


async def get_current_user(db: Annotated[AsyncSession, Depends(get_db)]) -> User:
    """STUB: возвращает тестового пользователя.

    TODO: заменить на реальную OIDC-валидацию JWT при подключении Keycloak.
    Сигнатура (зависимость от БД) сохранится — замена будет точечной.
    """
    user = await db.get(User, _STUB_USER_ID)
    if user is None:
        user = User(id=_STUB_USER_ID, email="dev@local", name="Dev User", department="IT")
        db.add(user)
        await db.commit()
        await db.refresh(user)
    return user
