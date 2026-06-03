# browserytools-holding

Закрытая корпоративная замена iLovePDF и набор офисных утилит для сотрудников холдинга (~10k пользователей). Всё работает внутри контура — данные не уходят наружу.

## Требования

- **Node.js** 22+ и **npm** 10+ — фронтенд и монорепо
- **Python** 3.12+ и **uv** — бэкенд
- **Docker** + Docker Compose — локальная инфраструктура (PostgreSQL, Redis, MinIO)
- **just** — раннер команд (`cargo install just` или `brew install just`)
- **Rust** — только для сборки десктопа (Tauri)

## Quickstart

```bash
git clone <repo> && cd akron-tools
cp infra/compose/.env.example infra/compose/.env
cp apps/api/.env.example apps/api/.env
just install        # npm install + uv sync
just up             # PostgreSQL + Redis + MinIO (docker compose)
just db-migrate     # миграции БД
just dev            # API + Celery worker + Web одновременно
```

Web — http://localhost:5173, API (Swagger) — http://localhost:8000/docs, MinIO Console — http://localhost:9001.

## Порты

| Сервис         | Порт  |
| -------------- | ----- |
| Frontend       | 5173  |
| Backend API    | 8000  |
| PostgreSQL     | 5432  |
| Redis          | 6379  |
| MinIO API      | 9000  |
| MinIO Console  | 9001  |
| Ollama (опц.)  | 11434 |
| LiteLLM (опц.) | 4000  |

## Команды

`just` без аргументов — список всех команд. Основные: `install`; `up` / `up-ai` / `down` / `nuke`; `dev` (и `dev-web` / `dev-api` / `dev-worker` / `dev-desktop`); `db-migrate` / `db-make` / `db-reset` / `db-shell`; `lint` / `fmt` / `typecheck` / `test` / `check`; `clean`.

## Структура

```
apps/        web (React + HeroUI), desktop (Tauri 2), api (FastAPI)
packages/    ui, api-client, tools-registry, prompts, analytics-client
infra/       compose (docker compose), docker (Dockerfile-ы)
docs/        architecture (ADR, Tauri), conventions (кодстайл, коммиты, git)
tasks/       описания задач для разработки
```

## Документация

- [CLAUDE.md](CLAUDE.md) — правила, конвенции и статус проекта (память для агента).
- [docs/conventions/](docs/conventions/) — кодстайл, конвенция коммитов, git-workflow.
- [docs/architecture/](docs/architecture/) — архитектура и ADR.

## Технические решения

| Решение         | Альтернатива   | Почему так                           |
| --------------- | -------------- | ------------------------------------ |
| npm workspaces  | —              | используется в команде               |
| Tauri 2         | Electron       | меньше бандл, нативный WebView       |
| HeroUI v3       | shadcn / Radix | решение команды + MCP для агента     |
| FastAPI         | Django / Flask | async, OpenAPI, типы Pydantic        |
| pypdf + pikepdf | PyMuPDF        | permissive-лицензии (PyMuPDF — AGPL) |
| Celery          | ARQ / RQ       | battle-tested для тяжёлых задач      |
| MinIO           | S3 / Azure     | self-hosted, закрытый контур         |

## Заметки

- **Tauri**: подпись и нотаризация (.dmg / .msi) — на стороне IT (см. [docs/architecture/tauri.md](docs/architecture/tauri.md)).
- **PostgreSQL**: партиционирование `event_logs` важно с самого начала (при 10k пользователей таблица растёт быстро).
