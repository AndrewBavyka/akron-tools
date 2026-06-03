# Задача 08: Аналитика использования и логирование ошибок

## Цель

Сделать понимание того, **чем реально пользуются** и видимость ошибок без внешних SaaS. Всё хранится в нашей PostgreSQL, читается из Grafana.

## Контекст

- Закрытый контур — никаких облачных Sentry/PostHog/Plausible
- Уже есть FastAPI, PG, Redis, UI-каркас
- Цель — небольшое, но рабочее логирование. Не нужно соревноваться с DataDog

## Что должно появиться

### Бэкенд

```
apps/api/src/api/
├── db/
│   ├── models/
│   │   ├── event_log.py            (новая модель)
│   │   └── error_log.py            (новая модель)
│   └── migrations/versions/
│       └── 0002_analytics_tables.py (с партиционированием)
├── routers/
│   └── analytics.py                (POST /events, POST /errors)
├── schemas/
│   └── analytics.py
├── services/
│   ├── analytics/
│   │   ├── __init__.py
│   │   ├── base.py                  (EventSink Protocol)
│   │   ├── service.py               (AnalyticsService)
│   │   ├── sinks.py                 (PostgresEventSink + InMemorySink для тестов)
│   │   └── reports.py               (готовые SQL-запросы для дашбордов)
│   └── errors/
│       ├── __init__.py
│       ├── service.py               (ErrorLogService + fingerprinting)
│       └── fingerprint.py           (грузповка одинаковых ошибок)
├── middleware/
│   └── error_capture.py             (ловит unhandled exceptions, шлёт в error_logs)
└── deps.py                          (+ get_analytics_service, get_error_log_service)
```

### Фронтенд

```
packages/analytics-client/
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── index.ts
│   ├── client.ts                    (Analytics singleton)
│   ├── session.ts                   (session_id в localStorage)
│   ├── queue.ts                     (батчинг и retry)
│   ├── error-handler.ts             (window error handlers)
│   ├── types.ts                     (EventType enum, EventPayload)
│   └── tool-tracker.ts              (helper для tracker'а инструмента)
└── tests/

apps/web/src/
├── main.tsx                         (инициализация analytics)
├── providers/
│   └── AnalyticsProvider.tsx        (контекст для React)
└── ...

packages/ui/src/
├── components/
│   └── ToolErrorBoundary/           (обновлён: шлёт ошибки в analytics)
└── hooks/
    └── useJob.ts                    (обновлён: трекает tool_started/completed/failed)
```

### Grafana

```
infra/grafana/
├── README.md
└── dashboards/
    ├── tool-usage.json              (топ инструментов, DAU)
    └── errors.json                  (топ ошибок, тренды)
```

## Технические требования

### БД схема

**event_logs** (с партиционированием по месяцам):

```sql
CREATE TABLE event_logs (
    id            UUID NOT NULL,
    user_id       UUID,
    session_id    UUID NOT NULL,
    event_type    VARCHAR(64) NOT NULL,
    tool_slug     VARCHAR(128),
    metadata      JSONB NOT NULL DEFAULT '{}',
    duration_ms   INTEGER,
    success       BOOLEAN,
    user_agent    TEXT,
    platform      VARCHAR(16),
    request_id    UUID,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Создать партиции на 3 месяца вперёд через миграцию
-- + cron-задачу для создания будущих партиций (отдельная Celery beat task)

CREATE INDEX idx_event_logs_type_created ON event_logs (event_type, created_at DESC);
CREATE INDEX idx_event_logs_tool_created ON event_logs (tool_slug, created_at DESC);
CREATE INDEX idx_event_logs_session ON event_logs (session_id);
CREATE INDEX idx_event_logs_user ON event_logs (user_id, created_at DESC);
```

**error_logs**:

```sql
CREATE TABLE error_logs (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fingerprint  VARCHAR(64) NOT NULL UNIQUE,
    source       VARCHAR(16) NOT NULL,    -- 'frontend' | 'backend' | 'celery'
    level        VARCHAR(16) NOT NULL,    -- 'error' | 'critical'
    message      TEXT NOT NULL,
    stack        TEXT,
    context      JSONB NOT NULL DEFAULT '{}',
    count        INTEGER NOT NULL DEFAULT 1,
    first_seen   TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen    TIMESTAMPTZ NOT NULL DEFAULT now(),
    resolved_at  TIMESTAMPTZ,
    resolved_by  UUID
);

CREATE INDEX idx_error_logs_unresolved ON error_logs (last_seen DESC) WHERE resolved_at IS NULL;
CREATE INDEX idx_error_logs_source ON error_logs (source, last_seen DESC);
```

### Список event_type (закрытый enum)

```python
class EventType(str, Enum):
    # Session
    SESSION_STARTED = "session_started"
    SESSION_ENDED = "session_ended"
    
    # Navigation
    PAGE_VIEWED = "page_viewed"
    
    # Tools
    TOOL_OPENED = "tool_opened"
    TOOL_STARTED = "tool_started"
    TOOL_COMPLETED = "tool_completed"
    TOOL_FAILED = "tool_failed"
    
    # Files
    FILE_UPLOADED = "file_uploaded"
    FILE_DOWNLOADED = "file_downloaded"
    
    # Search
    SEARCH_PERFORMED = "search_performed"
    SEARCH_RESULT_CLICKED = "search_result_clicked"
    
    # UI
    THEME_CHANGED = "theme_changed"
    LANGUAGE_CHANGED = "language_changed"
```

Добавление нового типа = миграция + обновление enum.

### Endpoint'ы

**POST /api/v1/analytics/events**
```json
{
  "events": [
    {
      "type": "tool_completed",
      "session_id": "uuid",
      "tool_slug": "pdf-merge",
      "duration_ms": 3450,
      "success": true,
      "metadata": {"files_count": 3, "total_size_kb": 1024},
      "user_agent": "...",
      "platform": "web",
      "timestamp": "2026-..."
    }
  ]
}
```
- Принимает батч (макс 100)
- Rate limit: 100/min на IP через slowapi
- 202 Accepted сразу, обработка асинхронно
- В backend `user_id` подставляется из текущего пользователя (если auth включен — пока stub)

**POST /api/v1/analytics/errors**
```json
{
  "source": "frontend",
  "level": "error",
  "message": "...",
  "stack": "...",
  "context": {
    "url": "/tools/pdf-merge",
    "user_agent": "...",
    "tool_slug": "pdf-merge"
  }
}
```
- Бэк генерит fingerprint из (source + message hash + первые 3 строки stack)
- Если такой fingerprint уже есть — increment count, update last_seen
- Если новый — INSERT
- Rate limit: 50/min на IP

### Сервис аналитики (SOLID пример)

```python
# services/analytics/base.py
class EventSink(Protocol):
    async def write(self, events: list[Event]) -> None: ...

# services/analytics/sinks.py
class PostgresEventSink:
    def __init__(self, session_factory): ...
    async def write(self, events): 
        # bulk insert через session
        ...

class InMemorySink:
    """Для тестов"""
    def __init__(self): self.events = []
    async def write(self, events): self.events.extend(events)

# services/analytics/service.py
class AnalyticsService:
    def __init__(self, sink: EventSink):  # DIP: зависит от Protocol
        self.sink = sink
    
    async def log_events(self, events: list[Event]) -> None:
        # Валидация, обогащение, отправка в sink
        validated = [self._validate(e) for e in events]
        await self.sink.write(validated)
    
    async def get_top_tools(self, days: int = 7, limit: int = 20):
        # Готовый запрос для дашборда
        ...
```

### Middleware ловли ошибок бэка

```python
# middleware/error_capture.py
class ErrorCaptureMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            await self._log_error(request, exc)
            raise  # пробрасываем дальше — exception_handlers обработают response
    
    async def _log_error(self, request, exc):
        # Не логируем 4xx (ожидаемые ошибки), только 5xx и DomainError с status_code >= 500
        ...
```

### Celery error handler

Celery worker'ы тоже должны логировать необработанные исключения:

```python
# tasks/__init__.py
from celery.signals import task_failure

@task_failure.connect
def handle_task_failure(sender, task_id, exception, traceback, einfo, **kw):
    # Шлём в error_logs с source='celery'
    ...
```

### Фронтенд клиент аналитики

```typescript
// packages/analytics-client/src/client.ts
class Analytics {
  private queue: Event[] = [];
  private flushInterval: number;
  private sessionId: string;
  
  constructor(config: AnalyticsConfig) {
    this.sessionId = getOrCreateSessionId();
    this.startFlushTimer();
    this.attachUnloadHandler();
  }
  
  track(type: EventType, props?: Record<string, unknown>) {
    this.queue.push({
      type,
      session_id: this.sessionId,
      timestamp: new Date().toISOString(),
      platform: detectPlatform(),
      user_agent: navigator.userAgent,
      ...props,
    });
    
    if (this.queue.length >= 20) this.flush();
  }
  
  trackError(error: Error, context?: Record<string, unknown>) {
    // Отдельный endpoint, шлём сразу без батчинга
    void fetch(`${this.apiUrl}/api/v1/analytics/errors`, {
      method: "POST",
      body: JSON.stringify({...}),
    });
  }
  
  trackTool(slug: string) {
    const startTime = performance.now();
    this.track("tool_opened", { tool_slug: slug });
    
    return {
      start: (metadata?: object) => 
        this.track("tool_started", { tool_slug: slug, metadata }),
      complete: (metadata?: object) =>
        this.track("tool_completed", { 
          tool_slug: slug, 
          duration_ms: Math.round(performance.now() - startTime),
          success: true,
          metadata 
        }),
      fail: (errorCode: string) =>
        this.track("tool_failed", { 
          tool_slug: slug,
          duration_ms: Math.round(performance.now() - startTime),
          success: false,
          metadata: { error_code: errorCode },
        }),
    };
  }
  
  private flush() {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, 100);
    
    // beforeunload — используй sendBeacon
    if (document.visibilityState === "hidden") {
      navigator.sendBeacon(
        `${this.apiUrl}/api/v1/analytics/events`,
        JSON.stringify({ events: batch })
      );
    } else {
      fetch(/* normal POST */).catch(() => {
        // Retry через localStorage
        this.saveToLocalStorage(batch);
      });
    }
  }
}

export const analytics = new Analytics({ ... });
```

### Глобальные error handlers

```typescript
// packages/analytics-client/src/error-handler.ts
export function attachGlobalErrorHandlers(client: Analytics) {
  window.addEventListener("error", (event) => {
    client.trackError(event.error ?? new Error(event.message), {
      url: window.location.href,
      filename: event.filename,
      line: event.lineno,
      col: event.colno,
    });
  });
  
  window.addEventListener("unhandledrejection", (event) => {
    const error = event.reason instanceof Error 
      ? event.reason 
      : new Error(String(event.reason));
    client.trackError(error, { 
      type: "unhandledrejection",
      url: window.location.href,
    });
  });
}
```

### ToolErrorBoundary (обновлённый)

В `packages/ui/src/components/ToolErrorBoundary/`:
- Ловит React-ошибки в `componentDidCatch`
- Вызывает `analytics.trackError(error, { tool_slug, react_component_stack })`
- Показывает HeroUI `Card` с сообщением и кнопкой "Перезагрузить инструмент"

### Интеграция в useJob

```typescript
// packages/ui/src/hooks/useJob.ts
const tracker = analytics.trackTool(toolSlug);

const start = async (files, options) => {
  tracker.start({ files_count: files.length, total_size_kb: ... });
  try {
    // ... запуск job
  } catch (err) {
    tracker.fail("upload_failed");
    throw err;
  }
};

// Когда job завершён успешно:
tracker.complete({ result_size_kb: ... });
```

### Что НЕ трекать (приватность)

- ❌ Содержимое файлов
- ❌ Имена файлов (только тип расширения)
- ❌ Введённый текст пользователя
- ❌ Конкретные значения параметров инструмента, если они могут содержать PII

Трекать **можно**:
- ✅ Размеры файлов
- ✅ MIME-типы / расширения
- ✅ Длительности операций
- ✅ Успех/неуспех
- ✅ Коды ошибок (не сами тексты)

### SQL для дашбордов (services/analytics/reports.py)

```python
class AnalyticsReports:
    async def top_tools(self, days: int = 7, limit: int = 20):
        # SELECT tool_slug, COUNT(*) FROM event_logs 
        # WHERE event_type = 'tool_completed' AND created_at > now() - interval '...'
        # GROUP BY tool_slug ORDER BY 2 DESC LIMIT ...
        ...
    
    async def unused_tools(self, days: int = 30):
        # Инструменты из реестра, по которым нет событий
        ...
    
    async def daily_active_users(self, days: int = 30):
        # COUNT(DISTINCT session_id) GROUP BY date
        ...
    
    async def average_tool_duration(self, tool_slug: str | None = None):
        # AVG(duration_ms) WHERE event_type = 'tool_completed'
        ...
    
    async def top_errors(self, days: int = 7, limit: int = 20):
        # FROM error_logs ORDER BY count DESC LIMIT ...
        # Только unresolved
        ...
    
    async def platform_distribution(self):
        # platform, COUNT(*) FROM event_logs GROUP BY platform
        ...
```

Эти запросы доступны через:
- Внутренний admin API `/api/v1/admin/reports/*` (тоже через get_current_user, но в будущем — admin scope)
- Прямые SQL-запросы из Grafana (через PG datasource)

### Grafana dashboards

В `infra/grafana/dashboards/` положи готовые JSON для:

**tool-usage.json:**
- Bar chart: топ-20 инструментов за неделю
- Time series: DAU за 30 дней
- Pie chart: распределение по платформам
- Bar chart: инструменты без использования за месяц (кандидаты на удаление)
- Histogram: распределение длительности по инструментам

**errors.json:**
- Table: топ unresolved ошибок (count DESC)
- Time series: новые ошибки в день
- Pie chart: по source (frontend/backend/celery)

В README.md `infra/grafana/` опиши как импортировать dashboards.

## Тесты

- Unit: AnalyticsService с InMemorySink, проверка валидации, fingerprinting
- Integration: запись через PostgresEventSink в testcontainer PG, проверка партиций
- Frontend: моки fetch, проверка батчинга и retry
- E2E: открытие инструмента → проверка появления tool_opened событий в БД

## Definition of Done

- [ ] Миграции 0002 создают event_logs (с партиционированием) и error_logs
- [ ] `POST /api/v1/analytics/events` принимает батч, складывает в БД
- [ ] `POST /api/v1/analytics/errors` группирует по fingerprint
- [ ] Frontend `analytics.track()` шлёт события (видно в БД при использовании UI)
- [ ] Открытие любой страницы создаёт `page_viewed` событие
- [ ] Открытие инструмента создаёт `tool_opened`
- [ ] Брошенная Error на фронте долетает в error_logs со stack
- [ ] Unhandled exception на бэке тоже долетает в error_logs
- [ ] Celery task failure тоже логируется
- [ ] Rate limiting работает (попытка >100 запросов в минуту → 429)
- [ ] PII не логируется (проверь юнит-тесты)
- [ ] Grafana dashboards импортируются и показывают реальные данные
- [ ] Тесты unit + integration зелёные
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не пиши синхронные блокирующие вставки в эндпоинте `/analytics/events` — всё через async
- ❌ Не делай поле metadata произвольной структуры — описывай схему для каждого event_type через TypedDict / Pydantic
- ❌ Не используй cookie без HttpOnly если хранишь там session_id — лучше localStorage (он не уходит на сервер автоматом)
- ❌ Не подключай PostHog/Sentry/Plausible — даже self-hosted сейчас не нужны
- ❌ Не логируй full JSON request body в access log — там может быть PII
- ❌ Не отключай rate limiting на /analytics/* — иначе DOS

## Когда задача готова

1. Демо: используй UI 5 минут → покажи в БД накопившиеся события
2. Брось ошибку в DevTools → покажи запись в error_logs
3. Импортируй dashboard в Grafana → покажи топ инструментов
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
