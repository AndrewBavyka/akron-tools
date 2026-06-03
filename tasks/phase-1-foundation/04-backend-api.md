# Задача 04: Backend каркас (FastAPI + PG + Redis + MinIO + Celery)

## Цель

Создать рабочий FastAPI-каркас с подключениями к PostgreSQL, Redis, MinIO, очередью задач на Celery и заглушкой аутентификации. После этой задачи у нас есть HTTP-API на 8000 порту с health-чеками, демо-эндпоинтом загрузки файлов, рабочей Celery-задачей и Swagger-документацией.

## Контекст

- Монорепо и tooling уже настроены
- Используем **Python 3.12+** через **uv** (новый быстрый менеджер пакетов)
- Аутентификация **пока заглушка** — возвращает тестового пользователя
- БД — PostgreSQL 17, через SQLAlchemy 2.0 async
- Очередь — Celery + Redis
- Файловое хранилище — MinIO (S3-compatible)

## Что должно появиться

```
apps/api/
├── pyproject.toml             (uv-based, точные версии)
├── uv.lock
├── README.md
├── .env.example
├── .env                       (в .gitignore)
├── alembic.ini
├── src/
│   └── api/
│       ├── __init__.py
│       ├── main.py            (FastAPI app, lifespan, CORS, exception handlers)
│       ├── config.py          (pydantic-settings)
│       ├── deps.py            (DI: get_db, get_redis, get_storage, get_current_user)
│       ├── celery_app.py      (Celery instance)
│       ├── logging.py         (structlog config)
│       │
│       ├── routers/
│       │   ├── __init__.py
│       │   ├── health.py      (/health, /ready)
│       │   ├── auth/
│       │   │   ├── __init__.py
│       │   │   └── README.md  (заглушка — здесь будет OIDC)
│       │   └── tools/
│       │       ├── __init__.py
│       │       └── _demo.py   (демо-эндпоинт для проверки пайплайна)
│       │
│       ├── schemas/
│       │   ├── __init__.py
│       │   ├── common.py      (общие модели: JobStatus, FileRef, ErrorResponse)
│       │   └── _demo.py
│       │
│       ├── services/
│       │   ├── __init__.py
│       │   └── _demo.py       (демо-сервис, показывает паттерн)
│       │
│       ├── storage/
│       │   ├── __init__.py
│       │   ├── base.py        (interface FileStorage)
│       │   ├── minio.py       (реализация MinIO)
│       │   └── exceptions.py
│       │
│       ├── tasks/
│       │   ├── __init__.py
│       │   └── _demo.py       (демо-Celery task)
│       │
│       ├── db/
│       │   ├── __init__.py
│       │   ├── base.py        (DeclarativeBase, async sessionmaker)
│       │   ├── session.py     (engine, get_db dependency)
│       │   ├── models/
│       │   │   ├── __init__.py
│       │   │   ├── user.py    (минимальная модель, для будущего OIDC)
│       │   │   └── job.py     (JobStatus tracking)
│       │   └── migrations/
│       │       ├── env.py
│       │       ├── script.py.mako
│       │       └── versions/
│       │           └── 0001_initial.py
│       │
│       ├── middleware/
│       │   ├── __init__.py
│       │   ├── request_id.py  (UUID per request → header X-Request-ID)
│       │   └── logging.py     (structured access log)
│       │
│       └── exceptions.py      (типизированные доменные исключения)
└── tests/
    ├── conftest.py
    ├── unit/
    │   └── test__demo_service.py
    └── integration/
        └── test__demo_endpoint.py  (с testcontainers)
```

## Технические требования

### Stack (точные версии)
- `fastapi` 0.115.x
- `uvicorn[standard]`
- `pydantic` 2.x + `pydantic-settings`
- `sqlalchemy[asyncio]` 2.0.x
- `asyncpg`
- `alembic`
- `celery[redis]` 5.x
- `redis` (python client)
- `minio` (S3 SDK)
- `python-multipart` (для file upload)
- `structlog`
- `prometheus-fastapi-instrumentator` (для метрик в будущем)

Dev:
- `pytest`, `pytest-asyncio`, `pytest-cov`
- `httpx` (тестовый клиент)
- `testcontainers[postgres,redis,minio]`
- `factory-boy`, `faker`

### config.py через pydantic-settings
```python
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    
    env: str = Field(default="dev", description="dev|staging|prod")
    api_host: str = "0.0.0.0"
    api_port: int = 8000
    
    database_url: str = Field(...)
    redis_url: str = Field(default="redis://localhost:6379/0")
    
    minio_endpoint: str = Field(default="localhost:9000")
    minio_access_key: str = Field(...)
    minio_secret_key: str = Field(...)
    minio_bucket: str = Field(default="browserytools-files")
    minio_secure: bool = False
    
    celery_broker_url: str = Field(default="redis://localhost:6379/1")
    celery_result_backend: str = Field(default="redis://localhost:6379/2")
    
    max_upload_size_mb: int = 100
    file_ttl_hours: int = 2
    
    cors_origins: list[str] = ["http://localhost:5173"]
    
    log_level: str = "INFO"
    log_format: str = "json"   # json | console

settings = Settings()
```

### FastAPI main.py
- Lifespan: открыть/закрыть connection pools (PG, Redis), инициализировать MinIO bucket
- CORSMiddleware с настройками из config
- Exception handlers для типизированных исключений
- Подключение всех роутеров
- Prometheus instrumentator (на /metrics)
- Регистрация middleware: request_id → access log → CORS

### Эндпоинты этой задачи

#### GET /health
```python
@router.get("/health")
async def health():
    return {"status": "ok"}
```
Liveness — отвечает что процесс жив.

#### GET /ready
Readiness — проверяет PG ping, Redis ping, MinIO bucket existence. Если что-то не работает — 503.

#### POST /api/v1/tools/_demo
- Принимает file (multipart/form-data)
- Валидирует размер (≤ max_upload_size_mb)
- Кладёт в MinIO в bucket с key `_demo/{uuid}/{filename}`
- Создаёт запись в job_status (id, type='_demo', status='pending')
- Ставит Celery task `demo_task(job_id, file_key)`
- Возвращает `{"job_id": "...", "status": "pending"}`

#### GET /api/v1/jobs/{job_id}
- Возвращает статус задачи из БД
- Если status=success — добавляет presigned URL на результат

### Demo Celery task
- Спит 5 секунд
- Логирует через structlog
- Меняет статус job на 'success'
- Сохраняет в БД ссылку на "результат" (просто тот же файл)

### Auth-заглушка
В `routers/auth/__init__.py` создай эндпоинт `/auth/me` который возвращает тестового пользователя:
```python
@router.get("/me")
async def me(current_user: User = Depends(get_current_user)):
    return current_user
```

В `deps.py` функция `get_current_user`:
```python
async def get_current_user(
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    STUB: возвращает тестового пользователя.
    TODO: заменить на реальную OIDC-валидацию через JWT 
    при подключении Keycloak.
    """
    stub_id = UUID("00000000-0000-0000-0000-000000000001")
    user = await db.get(User, stub_id)
    if not user:
        user = User(
            id=stub_id,
            email="dev@local",
            name="Dev User",
            department="IT",
        )
        db.add(user)
        await db.commit()
    return user
```

В `routers/auth/README.md` опиши план перехода на OIDC.

### Storage (SOLID — DIP пример)

```python
# storage/base.py
from typing import Protocol
from datetime import timedelta

class FileStorage(Protocol):
    async def put(self, key: str, data: BinaryIO, content_type: str) -> None: ...
    async def get(self, key: str) -> bytes: ...
    async def delete(self, key: str) -> None: ...
    async def presigned_url(self, key: str, ttl: timedelta) -> str: ...
    async def exists(self, key: str) -> bool: ...
```

```python
# storage/minio.py
class MinioStorage:
    """Реализация FileStorage поверх MinIO/S3."""
    
    def __init__(self, settings: Settings): ...
    async def put(...): ...
    # и т.д.
```

В `deps.py` есть `get_storage() -> FileStorage`. В тестах подменяется на `InMemoryStorage`.

### Структурированное логирование
- `structlog` настроен на JSON-вывод в проде, человеческий в dev
- В каждой записи: timestamp, level, request_id (если есть), user_id (если есть), event
- Middleware request_logging логирует каждый HTTP запрос: method, path, status, duration_ms, user_id, request_id

### БД и миграции
- Alembic настроен на async-режим
- Начальная миграция 0001 создаёт таблицы:
  - `users` (минимум: id UUID, email, name, department, created_at, updated_at)
  - `job_status` (id UUID, type str, status enum, user_id FK, input_keys jsonb, result_key, error jsonb, created_at, updated_at, completed_at)
- В `db/models/` каждая модель — отдельный файл
- Используй `Mapped[T]` синтаксис SQLAlchemy 2.0

### Exception model
```python
# exceptions.py
class DomainError(Exception):
    """Базовая ошибка домена."""
    code: str = "DOMAIN_ERROR"
    status_code: int = 400

class FileTooLargeError(DomainError):
    code = "FILE_TOO_LARGE"
    status_code = 413

class JobNotFoundError(DomainError):
    code = "JOB_NOT_FOUND"
    status_code = 404

# В main.py регистрируем handler:
@app.exception_handler(DomainError)
async def domain_error_handler(req, exc):
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": str(exc)}},
    )
```

### CORS
Из config'а, по умолчанию `http://localhost:5173`. На прод — внутренний URL.

## Тесты

### Unit
- `test__demo_service.py` — тестируем сервис с моком storage и моком db. Покрываем happy + error path

### Integration (через testcontainers)
- Поднимается реальный PG + Redis + MinIO в контейнерах
- Тест `test__demo_endpoint.py` делает полный pipeline: upload → проверка job_status → ожидание Celery → проверка результата
- Celery в тестах в режиме `task_always_eager=True` или с отдельным worker'ом

### Конфтест
- Фикстуры: `db_session`, `redis_client`, `storage`, `test_client`
- Очистка БД между тестами

## Что НЕ входит в эту задачу

- ❌ Docker Compose для PG/Redis/MinIO — отдельная задача
- ❌ Реальная OIDC-аутентификация — только заглушка
- ❌ Конкретные инструменты (PDF и т.д.) — Phase 2
- ❌ Аналитика и error logging таблицы — отдельная задача
- ❌ Реестр инструментов в БД — отдельная задача
- ❌ AI-эндпоинты

## Definition of Done

- [ ] `uv sync` устанавливает зависимости
- [ ] `uv run uvicorn api.main:app --reload` поднимает API на :8000
- [ ] `/docs` показывает корректную Swagger-документацию
- [ ] `/health` отвечает 200
- [ ] `/ready` отвечает 200 когда все зависимости живы, 503 когда что-то лежит
- [ ] `POST /api/v1/tools/_demo` принимает файл, кладёт в MinIO, создаёт job
- [ ] Celery worker запускается командой `uv run celery -A api.celery_app worker`
- [ ] Demo task через 5 сек меняет статус job на 'success'
- [ ] `GET /api/v1/jobs/{id}` возвращает корректный статус
- [ ] `GET /auth/me` возвращает stub-пользователя
- [ ] Alembic migrate работает (`alembic upgrade head`)
- [ ] Все unit-тесты зелёные
- [ ] Все integration-тесты с testcontainers зелёные
- [ ] `ruff check` зелёный
- [ ] `mypy src` зелёный (strict)
- [ ] Логи структурированные, в JSON в dev можно переключить через env
- [ ] `.env.example` содержит все нужные переменные с комментариями
- [ ] README.md в apps/api описывает запуск
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не используй sync SQLAlchemy — всё async
- ❌ Не клади бизнес-логику в роутеры — сервисы отдельно (SRP)
- ❌ Не используй global state — всё через DI
- ❌ Не хардкодь URL'ы — всё через config
- ❌ Не оставляй `print()` — только structlog
- ❌ Не используй sync Celery с FastAPI без обёртки
- ❌ Не помечай `# type: ignore` без комментария почему

## Когда задача готова

1. Покажи Swagger по `/docs` со всеми эндпоинтами
2. Демо-цикл: curl upload → curl jobs/{id} → Celery воркер в логах → success
3. Покажи pytest вывод — все тесты зелёные
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
