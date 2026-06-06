# Browserytools-Holding — команды разработки. Запусти `just` без аргументов для списка.

set dotenv-load := true

# Показать все команды
default:
    @just --list

# === Setup ===

# Установить все зависимости (npm + uv)
install:
    npm install
    cd apps/api && uv sync

# === Infrastructure ===

# Поднять инфраструктуру (PG, Redis, MinIO)
up:
    cd infra/compose && docker compose up -d
    @echo "✓ Postgres:       localhost:5432"
    @echo "✓ Redis:          localhost:6379"
    @echo "✓ MinIO API:      localhost:9000"
    @echo "✓ MinIO Console:  localhost:9001"

# Поднять инфраструктуру + AI-сервисы (Ollama, LiteLLM из docker-compose.ai.yml)
up-ai:
    cd infra/compose && docker compose -f docker-compose.yml -f docker-compose.ai.yml --profile ai up -d

# Остановить всю инфраструктуру (данные сохраняются)
down:
    cd infra/compose && docker compose -f docker-compose.yml -f docker-compose.ai.yml --profile ai down

# Полный сброс: остановить и удалить volume (спрашивает подтверждение)
nuke:
    @echo "⚠️  Это УДАЛИТ все локальные данные (БД, файлы и т.д.)"
    @read -p "Введите 'yes' для продолжения: " confirm && [ "$confirm" = "yes" ]
    cd infra/compose && docker compose -f docker-compose.yml -f docker-compose.ai.yml --profile ai down -v

# Логи (опционально имя сервиса)
logs service="":
    cd infra/compose && docker compose logs -f {{ service }}

# === Drop-in инструменты (Stirling-PDF и др. за Traefik) ===
# Каталог: tools/catalog/<slug>/tool.yml. Включённые: tools/installed.yml.
# Генератор: tools/scripts/generate.py → docker-compose.tools.yml + tools/registry.json.

# Регенерировать compose+registry, поднять инструменты за Traefik, перечитать реестр в API
apply:
    uv run --project apps/api python tools/scripts/generate.py
    docker compose -f docker-compose.yml -f docker-compose.tools.yml up -d --remove-orphans
    @echo "→ перечитываю реестр в API (если запущен)…"
    -curl -fsS -X POST http://localhost:8000/internal/registry/reload && echo "" || echo "  (API не запущен — пропущено; реестр подхватится при старте)"

# Установить инструмент из каталога и применить
tool-install slug:
    uv run --project apps/api python tools/scripts/installed.py add {{ slug }}
    just apply

# Убрать инструмент: остановить контейнер, убрать из installed.yml, применить
tool-remove slug:
    -docker compose -f docker-compose.yml -f docker-compose.tools.yml rm -sf {{ slug }}
    uv run --project apps/api python tools/scripts/installed.py remove {{ slug }}
    just apply

# Показать включённые инструменты
tool-status:
    @echo "Включённые (tools/installed.yml):"
    @uv run --project apps/api python tools/scripts/installed.py list | sed 's/^/  • /' || true

# Показать доступные в каталоге
tool-catalog:
    @echo "Доступные (tools/catalog/):"
    @uv run --project apps/api python tools/scripts/installed.py catalog | sed 's/^/  • /' || true

# Скелет нового инструмента в каталоге из шаблона
tool-new slug:
    @test ! -d "tools/catalog/{{ slug }}" || (echo "✗ tools/catalog/{{ slug }} уже существует" && exit 1)
    mkdir -p "tools/catalog/{{ slug }}"
    sed 's/example-tool/{{ slug }}/' tools/scripts/templates/tool.yml.template > "tools/catalog/{{ slug }}/tool.yml"
    @echo "✓ создан tools/catalog/{{ slug }}/tool.yml — отредактируй его, затем: just tool-install {{ slug }}"

# === Development ===

# Полный dev: инфра + api + worker + web
dev: up
    just dev-api &
    just dev-worker &
    just dev-web &
    wait

# Только фронтенд
dev-web:
    npm run dev -w apps/web

# Только API
dev-api:
    cd apps/api && uv run uvicorn api.main:app --reload --host 0.0.0.0

# Только Celery-воркер
dev-worker:
    cd apps/api && uv run celery -A api.celery_app worker --loglevel=info

# Tauri (веб должен быть уже запущен)
dev-desktop:
    npm run dev -w apps/desktop

# === Database ===

# Применить миграции
db-migrate:
    cd apps/api && uv run alembic upgrade head

# Создать новую миграцию (autogenerate)
db-make name:
    cd apps/api && uv run alembic revision --autogenerate -m "{{ name }}"

# Сбросить БД (drop + create + migrate)
db-reset:
    @echo "⚠️  Сброс базы данных..."
    cd infra/compose && docker compose exec postgres psql -U bt -c "DROP DATABASE IF EXISTS browserytools;"
    cd infra/compose && docker compose exec postgres psql -U bt -c "CREATE DATABASE browserytools;"
    just db-migrate

# psql-шелл
db-shell:
    cd infra/compose && docker compose exec postgres psql -U bt -d browserytools

# === Quality ===

# Линт всего
lint:
    npm run lint
    cd apps/api && uv run ruff check src tests

# Форматировать всё
fmt:
    npm run format
    cd apps/api && uv run ruff format src tests

# Проверка типов всего
typecheck:
    npm run typecheck
    cd apps/api && uv run mypy src

# Все тесты (unit + integration)
test:
    npm run test
    cd apps/api && uv run pytest

# E2E (Playwright, chromium + webkit; браузеры: npx playwright install chromium webkit)
e2e:
    npm run e2e -w apps/web

# Все проверки (эквивалент CI; e2e запускается отдельно через `just e2e`)
check: lint typecheck test

# === Cleanup ===

# Очистить артефакты сборки
clean:
    rm -rf apps/web/dist apps/desktop/src-tauri/target
    find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
    find . -type d -name .pytest_cache -exec rm -rf {} + 2>/dev/null || true
