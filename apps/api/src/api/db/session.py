from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from ..config import settings

# Создание engine не открывает соединений — пул ленивый, поэтому импорт безопасен.
# Этот engine живёт в долгоиграющем процессе (FastAPI/uvicorn) с одним event loop.
engine: AsyncEngine = create_async_engine(settings.database_url, pool_pre_ping=True)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """FastAPI-зависимость: сессия БД на запрос."""
    async with SessionLocal() as session:
        yield session


@asynccontextmanager
async def session_scope() -> AsyncGenerator[AsyncSession, None]:
    """Сессия с ОДНОРАЗОВЫМ engine, привязанным к текущему event loop.

    Нужна для Celery-задач: каждая выполняется в своём `asyncio.run(...)` (новый loop),
    а asyncpg-соединения нельзя переиспользовать между loop'ами. Создаём engine на вызов
    и обязательно `dispose()` до закрытия loop — иначе «Event loop is closed».
    """
    task_engine = create_async_engine(settings.database_url)
    factory = async_sessionmaker(task_engine, expire_on_commit=False)
    try:
        async with factory() as session:
            yield session
    finally:
        await task_engine.dispose()
