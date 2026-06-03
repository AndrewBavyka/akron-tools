# Задача 05: Docker Compose для локальной разработки + just-команды

## Цель

Поднять всю необходимую инфраструктуру (PostgreSQL, Redis, MinIO) одной командой. Унифицировать команды разработки через `just`. После этой задачи `just dev` поднимает всё, что нужно для работы, в одном терминале.

## Контекст

- Frontend (`apps/web`) и Backend (`apps/api`) уже работают
- Им нужна инфраструктура: PG, Redis, MinIO
- Tauri не требует compose'а — он работает с тем же localhost:8000
- AI-сервисы (Ollama, vLLM, LiteLLM) добавляются опционально под профилем

## Что должно появиться

```
infra/
├── compose/
│   ├── docker-compose.yml         (основные сервисы)
│   ├── docker-compose.ai.yml      (Ollama, LiteLLM — под --profile ai)
│   ├── .env.example
│   ├── init/
│   │   ├── postgres/
│   │   │   └── 01-create-databases.sql
│   │   └── minio/
│   │       └── create-buckets.sh
│   └── README.md
├── docker/
│   └── (пустые папки api/, web/ для будущих Dockerfile)
└── ... 

В корне:
├── justfile                       (все команды разработки)
└── .env.example                   (обновлён — указывает на compose .env)
```

## Технические требования

### docker-compose.yml — основные сервисы

```yaml
name: browserytools-dev

services:
  postgres:
    image: postgres:17-alpine
    container_name: bt-postgres
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-bt}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-bt}
      POSTGRES_DB: ${POSTGRES_DB:-browserytools}
    ports:
      - "${POSTGRES_PORT:-5432}:5432"
    volumes:
      - postgres-data:/var/lib/postgresql/data
      - ./init/postgres:/docker-entrypoint-initdb.d:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-bt}"]
      interval: 5s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  redis:
    image: redis:7-alpine
    container_name: bt-redis
    ports:
      - "${REDIS_PORT:-6379}:6379"
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5
    restart: unless-stopped

  minio:
    image: minio/minio:latest
    container_name: bt-minio
    command: server /data --console-address ":9001"
    environment:
      MINIO_ROOT_USER: ${MINIO_ROOT_USER:-minio_admin}
      MINIO_ROOT_PASSWORD: ${MINIO_ROOT_PASSWORD:-minio_admin_password}
    ports:
      - "${MINIO_API_PORT:-9000}:9000"
      - "${MINIO_CONSOLE_PORT:-9001}:9001"
    volumes:
      - minio-data:/data
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:9000/minio/health/live"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  minio-init:
    image: minio/mc:latest
    depends_on:
      minio:
        condition: service_healthy
    volumes:
      - ./init/minio:/scripts:ro
    entrypoint: /bin/sh /scripts/create-buckets.sh
    restart: "no"

volumes:
  postgres-data:
  redis-data:
  minio-data:
```

### Init-скрипты

**postgres/01-create-databases.sql** — создаёт нужные БД, расширения:
```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
-- В одной БД нам пока хватит. На прод можно вынести analytics в отдельную.
```

**minio/create-buckets.sh** — создаёт нужные бакеты:
```bash
#!/bin/sh
set -e

mc alias set local http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD"

mc mb --ignore-existing local/browserytools-files
mc mb --ignore-existing local/browserytools-temp

# Lifecycle policy: temp файлы удаляются через 2 часа
mc ilm rule add --expire-days 1 local/browserytools-temp || true

echo "MinIO buckets initialized"
```

### docker-compose.ai.yml (опциональный, профиль ai)

```yaml
services:
  ollama:
    image: ollama/ollama:latest
    container_name: bt-ollama
    profiles: ["ai"]
    ports:
      - "11434:11434"
    volumes:
      - ollama-data:/root/.ollama
    restart: unless-stopped

  litellm:
    image: ghcr.io/berriai/litellm:main-stable
    container_name: bt-litellm
    profiles: ["ai"]
    ports:
      - "4000:4000"
    environment:
      LITELLM_MASTER_KEY: ${LITELLM_MASTER_KEY:-sk-dev-key}
    volumes:
      - ./litellm-config.yaml:/app/config.yaml:ro
    command: --config /app/config.yaml --port 4000
    depends_on:
      - ollama
    restart: unless-stopped

volumes:
  ollama-data:
```

Под профилем — то есть `docker compose --profile ai up -d`. Без профиля AI-сервисы не поднимаются (не всем разработчикам нужны).

### .env.example в infra/compose
```
# Postgres
POSTGRES_USER=bt
POSTGRES_PASSWORD=bt
POSTGRES_DB=browserytools
POSTGRES_PORT=5432

# Redis
REDIS_PORT=6379

# MinIO
MINIO_ROOT_USER=minio_admin
MINIO_ROOT_PASSWORD=minio_admin_password
MINIO_API_PORT=9000
MINIO_CONSOLE_PORT=9001

# LiteLLM (опц.)
LITELLM_MASTER_KEY=sk-dev-master-key-change-me
```

### justfile в корне

```just
# Browserytools-Holding dev commands

set dotenv-load := true

# Show all commands
default:
    @just --list

# === Setup ===

# Install all dependencies (npm + uv)
install:
    npm install
    cd apps/api && uv sync

# === Infrastructure ===

# Start infrastructure (PG, Redis, MinIO)
up:
    cd infra/compose && docker compose up -d
    @echo "✓ Postgres: localhost:5432"
    @echo "✓ Redis: localhost:6379"
    @echo "✓ MinIO API: localhost:9000"
    @echo "✓ MinIO Console: localhost:9001"

# Start infrastructure + AI services
up-ai:
    cd infra/compose && docker compose --profile ai up -d

# Stop all infrastructure
down:
    cd infra/compose && docker compose --profile ai down

# Stop and remove volumes (FULL RESET — confirms first)
nuke:
    @echo "⚠️  This will DELETE all local data (DB, files, etc.)"
    @read -p "Type 'yes' to continue: " confirm && [ "$confirm" = "yes" ]
    cd infra/compose && docker compose --profile ai down -v

# View logs
logs service="":
    cd infra/compose && docker compose logs -f {{service}}

# === Development ===

# Full dev: infra + api + web + celery worker (in separate processes)
dev: up
    just dev-api &
    just dev-worker &
    just dev-web &
    wait

# Run only frontend
dev-web:
    npm run dev -w apps/web

# Run only API
dev-api:
    cd apps/api && uv run uvicorn api.main:app --reload --host 0.0.0.0

# Run only Celery worker
dev-worker:
    cd apps/api && uv run celery -A api.celery_app worker --loglevel=info

# Run Tauri (assumes web is already running)
dev-desktop:
    npm run dev -w apps/desktop

# === Database ===

# Apply migrations
db-migrate:
    cd apps/api && uv run alembic upgrade head

# Create new migration (autogenerate)
db-make name:
    cd apps/api && uv run alembic revision --autogenerate -m "{{name}}"

# Reset DB (drop + create + migrate)
db-reset:
    @echo "⚠️  Resetting database..."
    cd infra/compose && docker compose exec postgres psql -U bt -c "DROP DATABASE IF EXISTS browserytools;"
    cd infra/compose && docker compose exec postgres psql -U bt -c "CREATE DATABASE browserytools;"
    just db-migrate

# Open psql shell
db-shell:
    cd infra/compose && docker compose exec postgres psql -U bt -d browserytools

# === Quality ===

# Lint everything
lint:
    npm run lint
    cd apps/api && uv run ruff check src tests

# Format everything
fmt:
    npm run format
    cd apps/api && uv run ruff format src tests

# Typecheck everything
typecheck:
    npm run typecheck
    cd apps/api && uv run mypy src

# Run all tests
test:
    npm run test
    cd apps/api && uv run pytest

# Run all quality checks (CI-equivalent)
check: lint typecheck test

# === Cleanup ===

# Clean build artifacts
clean:
    rm -rf apps/web/dist apps/desktop/src-tauri/target
    find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
    find . -type d -name .pytest_cache -exec rm -rf {} + 2>/dev/null || true
```

### README.md в infra/compose

Опиши:
- Что поднимается и на каких портах
- Как сменить порты (через .env)
- MinIO console: http://localhost:9001, логин/пароль из .env
- Как зайти в БД через psql
- Какие данные сохраняются между перезапусками (volumes)
- Как полностью обнулить состояние

### Обновление главного README.md

В корневом README обнови quickstart:
```bash
git clone ...
cp infra/compose/.env.example infra/compose/.env
just install
just up
just db-migrate
just dev
```

И таблица портов:
| Сервис | Порт |
|---|---|
| Frontend | 5173 |
| Backend API | 8000 |
| PostgreSQL | 5432 |
| Redis | 6379 |
| MinIO API | 9000 |
| MinIO Console | 9001 |
| Ollama (опц.) | 11434 |
| LiteLLM (опц.) | 4000 |

## Definition of Done

- [ ] `just install` устанавливает всё
- [ ] `just up` за < 30 сек поднимает PG + Redis + MinIO
- [ ] Все healthcheck'и зелёные (`docker compose ps`)
- [ ] MinIO console доступен на :9001, бакеты `browserytools-files` и `browserytools-temp` созданы
- [ ] `just db-migrate` применяет миграции
- [ ] `just dev` поднимает API + Celery worker + Web одновременно
- [ ] `just up-ai` поднимает дополнительно Ollama + LiteLLM
- [ ] `just down` корректно останавливает всё
- [ ] `just nuke` запрашивает подтверждение, чистит volumes
- [ ] `just check` (lint + typecheck + test) проходит зелёным
- [ ] README в infra/compose содержит реальные инструкции
- [ ] Корневой README обновлён с новым quickstart
- [ ] `.env.example` содержит все нужные переменные
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не публикуй порты MinIO/Postgres наружу (только localhost) — debug-режим
- ❌ Не используй `latest` тег для PG (используй `17-alpine`) — иначе репродуцируемость поедет
- ❌ Не складывай docker compose файлы в подпапку apps/api — инфраструктура общая
- ❌ Не клади credentials в docker-compose.yml — только env-переменные с дефолтами
- ❌ Не используй `restart: always` — это dev-окружение, `unless-stopped` ок

## Когда задача готова

1. `just up && docker compose ps` — все healthy
2. `just db-migrate` — миграции применены
3. `just dev` — открой :5173 (frontend), :8000/docs (API)
4. MinIO Console http://localhost:9001 — покажи бакеты
5. Обнови CLAUDE.md и PROGRESS.md
6. **Стоп** — жди review
