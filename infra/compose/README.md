# Локальная инфраструктура (docker compose)

Поднимает PostgreSQL, Redis и MinIO для локальной разработки. Управляется через
`just` (см. корневой `justfile`) или напрямую `docker compose`.

## Запуск

```bash
cp infra/compose/.env.example infra/compose/.env   # один раз
just up        # или: cd infra/compose && docker compose up -d
docker compose ps   # все сервисы должны быть healthy
```

AI-сервисы (Ollama, LiteLLM) — отдельно, под профилем: `just up-ai`.

## Сервисы и порты (только localhost)

| Сервис               | Порт  | Назначение                             |
| -------------------- | ----- | -------------------------------------- |
| PostgreSQL           | 5432  | основная БД                            |
| Redis                | 6379  | кэш, брокер Celery, бэкенд результатов |
| MinIO API            | 9000  | S3-совместимое хранилище               |
| MinIO Console        | 9001  | веб-консоль MinIO                      |
| Ollama (профиль ai)  | 11434 | локальные LLM                          |
| LiteLLM (профиль ai) | 4000  | LLM-прокси                             |

Порты меняются через `infra/compose/.env`.

## MinIO Console

http://localhost:9001 — логин/пароль из `.env` (`MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD`,
по умолчанию `minio_admin` / `minio_admin_password`). При старте создаются бакеты
`browserytools-files` и `browserytools-temp`.

## Доступ к БД

```bash
just db-shell    # psql внутри контейнера
# или снаружи:
psql postgresql://bt:bt@localhost:5432/browserytools
```

## Данные между перезапусками

Состояние хранится в именованных volume: `postgres-data`, `redis-data`, `minio-data`
(и `ollama-data` для профиля ai). `just down` останавливает контейнеры, **сохраняя данные**.

## Полный сброс

```bash
just nuke    # спросит подтверждение, затем down -v (УДАЛЯЕТ все volume и данные)
```

## Реплицируемость

Образы зафиксированы по тегам (`postgres:17-alpine`, `redis:7-alpine`). MinIO/AI-образы
используют подвижные теги (`latest`/`main-stable`) — при необходимости детерминизма закрепить.
