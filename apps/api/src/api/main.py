from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import redis.asyncio as aioredis
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from prometheus_fastapi_instrumentator import Instrumentator
from slowapi.errors import RateLimitExceeded

from .config import settings
from .db.session import engine
from .exceptions import DomainError
from .logging import configure_logging, get_logger
from .middleware.error_capture import ErrorCaptureMiddleware
from .middleware.logging import AccessLogMiddleware
from .middleware.request_id import RequestIdMiddleware
from .rate_limit import limiter
from .routers import admin, analytics, health, jobs
from .routers.auth import router as auth_router
from .routers.documents import DOCUMENT_ROUTERS
from .routers.tools import _demo as tools_demo
from .storage.minio import MinioStorage

logger = get_logger("api.lifespan")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    app.state.redis = aioredis.from_url(  # type: ignore[no-untyped-call]  # redis from_url без аннотаций
        settings.redis_url, decode_responses=True
    )
    storage = MinioStorage(settings)
    try:
        await storage.ensure_bucket()
    except Exception as exc:
        # На старте сервисы могут быть недоступны (dev без docker-compose) — не падаем.
        logger.warning("minio.bucket_init_failed", error=str(exc))
    app.state.storage = storage
    yield
    await app.state.redis.aclose()
    await engine.dispose()


app = FastAPI(title="BrowseryTools API", version="0.1.0", lifespan=lifespan)

# slowapi: лимитер в app.state + обработчик превышения (429).
app.state.limiter = limiter


@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded) -> JSONResponse:
    return JSONResponse(
        status_code=429,
        content={"error": {"code": "RATE_LIMITED", "message": "Too many requests"}},
    )


@app.exception_handler(DomainError)
async def domain_error_handler(request: Request, exc: DomainError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": str(exc)}},
    )


# Порядок: add_middleware — LIFO, поэтому добавленный последним выполняется первым (внешний).
# Исполнение: request_id -> access_log -> error_capture -> CORS -> приложение.
# error_capture обёрнут вокруг роутов (ловит их исключения), а request_id к этому моменту
# уже проставлен (он внешний) — его видно в контексте записываемой ошибки.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(ErrorCaptureMiddleware)
app.add_middleware(AccessLogMiddleware)
app.add_middleware(RequestIdMiddleware)

app.include_router(health.router)
app.include_router(auth_router)
app.include_router(tools_demo.router)
app.include_router(jobs.router)
app.include_router(analytics.router)
app.include_router(admin.router)
for _doc_router in DOCUMENT_ROUTERS:
    app.include_router(_doc_router)

Instrumentator().instrument(app).expose(app)
