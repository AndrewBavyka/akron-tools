from collections.abc import AsyncIterator, Iterator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from testcontainers.minio import MinioContainer
from testcontainers.postgres import PostgresContainer
from testcontainers.redis import RedisContainer

from api.config import Settings
from api.db.base import Base
from api.deps import get_db, get_session_factory, get_settings, get_storage
from api.main import app
from api.storage.minio import MinioStorage
from tests.conftest import docker_available

# Все тесты в integration/ требуют Docker.
pytestmark = pytest.mark.skipif(not docker_available(), reason="Docker недоступен")


@pytest.fixture(scope="session")
def test_settings() -> Iterator[Settings]:
    """Поднимает PG/Redis/MinIO в контейнерах и собирает Settings под них."""
    with (
        PostgresContainer("postgres:17-alpine") as pg,
        RedisContainer("redis:7-alpine") as redis,
        MinioContainer("minio/minio:latest") as minio,
    ):
        sync_url = pg.get_connection_url()
        async_url = sync_url.replace("postgresql+psycopg2://", "postgresql+asyncpg://")
        yield Settings(
            database_url=async_url,
            redis_url=f"redis://{redis.get_container_host_ip()}:{redis.get_exposed_port(6379)}/0",
            minio_endpoint=f"{minio.get_container_host_ip()}:{minio.get_exposed_port(9000)}",
            minio_access_key=minio.access_key,
            minio_secret_key=minio.secret_key,
            minio_bucket="test-bucket",
        )


@pytest_asyncio.fixture
async def session_factory(
    test_settings: Settings,
) -> AsyncIterator[async_sessionmaker[AsyncSession]]:
    engine = create_async_engine(test_settings.database_url)
    # Чистая схема на каждый тест — таблицы аналитики читаются агрегатно, поэтому
    # данные не должны протекать между тестами.
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)
    yield async_sessionmaker(engine, expire_on_commit=False)
    await engine.dispose()


@pytest_asyncio.fixture
async def db_session(
    session_factory: async_sessionmaker[AsyncSession],
) -> AsyncIterator[AsyncSession]:
    async with session_factory() as session:
        yield session


@pytest.fixture(autouse=True)
def _reset_rate_limiter() -> Iterator[None]:
    """Сбрасывает счётчики rate-limit между тестами (limiter — общий singleton)."""
    from api.rate_limit import limiter

    limiter.reset()
    yield
    limiter.reset()


@pytest_asyncio.fixture
async def client(
    test_settings: Settings,
    session_factory: async_sessionmaker[AsyncSession],
) -> AsyncIterator[AsyncClient]:
    storage = MinioStorage(test_settings)
    await storage.ensure_bucket()

    async def _override_get_db() -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_storage] = lambda: storage
    # Аналитика пишет в собственной сессии — направляем её в тестовый контейнер.
    app.dependency_overrides[get_session_factory] = lambda: session_factory

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as test_client:
        yield test_client

    app.dependency_overrides.clear()
