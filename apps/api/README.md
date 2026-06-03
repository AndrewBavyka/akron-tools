# browserytools-api

Бэкенд на **FastAPI + SQLAlchemy 2.0 (async) + Celery + Redis + PostgreSQL + MinIO**. Пакетный менеджер — **uv**, Python 3.12+.

## Установка

```bash
uv sync --project apps/api               # зависимости + dev-инструменты
cp apps/api/.env.example apps/api/.env    # при необходимости поправить
```

Локальные PG/Redis/MinIO поднимаются docker-compose (задача 05). Значения по умолчанию в `.env` рассчитаны на них.

## Запуск

```bash
# API (Swagger на http://localhost:8000/docs)
uv run --project apps/api uvicorn api.main:app --reload

# Celery-воркер
uv run --project apps/api celery -A api.celery_app worker --loglevel=info

# Миграции БД
cd apps/api && uv run alembic upgrade head
```

## Эндпоинты (этой задачи)

- `GET /health` — liveness.
- `GET /ready` — readiness (PG/Redis/MinIO); 503 при недоступности.
- `GET /auth/me` — текущий пользователь (сейчас **заглушка**, см. `src/api/routers/auth/README.md`).
- `POST /api/v1/tools/_demo` — загрузка файла → MinIO → job → Celery.
- `GET /api/v1/jobs/{job_id}` — статус задачи (+ presigned URL при success).
- `GET /metrics` — Prometheus.

## Проверки

```bash
uv run --project apps/api ruff check .
uv run --project apps/api mypy src
uv run --project apps/api pytest            # unit; integration пропускаются без Docker
```

## Архитектура

- **SOLID**: бизнес-логика в `services/`, не в роутерах; файловое хранилище — через интерфейс `storage/base.py` (Protocol), реализации MinIO/in-memory (DIP); зависимости — через `Depends`.
- **Async везде**: SQLAlchemy async + asyncpg; синхронный MinIO SDK обёрнут в потоки.
- **Логи**: structlog (JSON в проде, человекочитаемые в dev), request_id на каждый запрос.
- **Очередь**: тяжёлые операции — в Celery, эндпоинт возвращает `job_id`.
