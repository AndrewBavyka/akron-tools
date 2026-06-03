# Аналитика и логирование ошибок

Понимание того, чем пользуются сотрудники, и видимость ошибок — **без облачных SaaS**
(Sentry/PostHog/Plausible запрещены, закрытый контур). Всё хранится в нашей PostgreSQL и
читается готовыми SQL-отчётами (или напрямую из Grafana через PG datasource).

## Поток данных

```
Фронт (@browserytools/analytics-client)
  ├─ track(...)  → батч → POST /api/v1/analytics/events (202)  → event_logs
  └─ trackError  → сразу → POST /api/v1/analytics/errors (202) → error_logs (группировка по fingerprint)

Бэкенд
  ├─ ErrorCaptureMiddleware  → необработанные 5xx → error_logs (source=backend)
  └─ Celery task_failure     → падения задач       → error_logs (source=celery)
```

## Таблицы (миграция `0002_analytics_tables`)

- **event_logs** — события использования. Составной PK `(id, created_at)` — схема готова
  под партиционирование по месяцам (`PARTITION BY RANGE (created_at)`). Сейчас это **обычная
  таблица** (проще для dev/тестов); партиционирование + Celery beat для будущих партиций
  включим при реальном объёме (Phase 8). Индексы: по `(event_type, created_at)`,
  `(tool_slug, created_at)`, `session_id`, `(user_id, created_at)`.
- **error_logs** — ошибки, схлопнутые по `fingerprint` (UNIQUE). Повтор → `count++` и
  `last_seen=now`. Частичный индекс `WHERE resolved_at IS NULL` для незакрытых.

## Endpoints

| Метод | Путь                       | Назначение                         | Rate limit |
| ----- | -------------------------- | ---------------------------------- | ---------- |
| POST  | `/api/v1/analytics/events` | Батч событий (≤100) → 202          | 100/min/IP |
| POST  | `/api/v1/analytics/errors` | Одна ошибка, upsert по fingerprint | 50/min/IP  |
| GET   | `/api/v1/admin/reports/*`  | Готовые агрегаты (см. ниже)        | —          |

Rate limiting — `slowapi` (in-memory счётчик; для prod-мультиворкера переключим на Redis —
Phase 8). Превышение → 429. `user_id` подставляется на бэке из текущего пользователя (stub),
не из тела запроса. `request_id` берётся из middleware.

## Отчёты (`services/analytics/reports.py` → `/api/v1/admin/reports/*`)

`top-tools`, `unused-tools` (дифф со списком slug из реестра), `daily-active-users`,
`tool-duration`, `top-errors` (только unresolved), `platform-distribution`.

Эти же данные доступны Grafana напрямую через PG datasource (Grafana в этой задаче не
поднимали — достаточно данных в БД и reports).

## SOLID

`AnalyticsService` зависит от абстракции `EventSink` (Protocol), а не от хранилища:
`PostgresEventSink` (bulk insert) в проде, `InMemorySink` в тестах. Ошибки — `ErrorLogService`
(+ `compute_fingerprint`).

## Приватность

Трекаем: размеры, MIME/расширения, длительности, success/fail, коды ошибок.
**Не трекаем**: содержимое и имена файлов, введённый текст, значения параметров с PII.
Гарантируется на двух уровнях: фронт шлёт только обезличенные поля, бэкенд валидирует
`metadata` закрытой Pydantic-схемой (`extra="forbid"`) — лишние ключи отклоняются (422).
Полное тело запроса в access-log не пишем.

## Добавить тип события

1. `apps/api/src/api/analytics_events.py` — добавить значение в `EventType`.
2. `packages/analytics-client/src/types.ts` — добавить в union `EventType`.
3. (если новое поле metadata) — `EventMetadata` на бэке и во фронте.
