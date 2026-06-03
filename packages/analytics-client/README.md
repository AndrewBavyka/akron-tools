# @browserytools/analytics-client

Клиент аналитики использования и логирования ошибок. **Self-hosted**, без облачных SaaS
(никаких Sentry/PostHog/Plausible — см. CLAUDE.md). Все данные уходят на наш бэкенд
(`POST /api/v1/analytics/events` и `/errors`) и хранятся в PostgreSQL.

## Использование

```ts
import { createAnalytics, attachGlobalErrorHandlers } from '@browserytools/analytics-client';

const analytics = createAnalytics({ apiBaseUrl: 'http://localhost:8000', platform: 'web' });
attachGlobalErrorHandlers(analytics); // window.error + unhandledrejection → /errors

analytics.track('page_viewed', { metadata: { path: '/' } });

// Жизненный цикл инструмента (duration_ms считается автоматически):
const tool = analytics.trackTool('pdf-merge');
tool.start({ files_count: 3, total_size_kb: 1024 });
tool.complete({ result_size_kb: 512 });
// или tool.fail('upload_failed');
```

## Что внутри

| Файл               | Назначение                                                        |
| ------------------ | ----------------------------------------------------------------- |
| `client.ts`        | `Analytics`: батчинг событий, sendBeacon на скрытии вкладки       |
| `queue.ts`         | Очередь + retry-буфер в localStorage (досылка после сбоя сети)    |
| `session.ts`       | `session_id` (UUID) в localStorage — **не cookie**                |
| `error-handler.ts` | Глобальные `window.error` / `unhandledrejection`                  |
| `tool-tracker.ts`  | Хелпер `createToolTracker(client, slug)`                          |
| `types.ts`         | `EventType` (зеркало бэкенда), `EventMetadata`, `AnalyticsConfig` |

## Поведение

- **Батчинг**: события копятся и шлются пачкой при достижении `batchSize` (20) либо
  по таймеру (`flushIntervalMs`, 5с). Лимит батча — 100 (совпадает с бэкендом).
- **Закрытие вкладки**: на `visibilitychange=hidden` flush через `navigator.sendBeacon`.
- **Retry**: непролитый из-за сети батч сохраняется в localStorage и до-сылается позже.
- **Ошибки**: `trackError` шлёт сразу (без батча), сбой отправки молча игнорируется.

## Приватность (строго)

Трекаем только обезличенное: размеры файлов, MIME/расширения, длительности,
success/fail, коды ошибок. **Не трекаем**: содержимое и имена файлов, введённый текст,
значения параметров с PII. Бэкенд дополнительно валидирует `metadata` закрытой схемой
(`extra="forbid"`), поэтому лишние ключи отклоняются.

## События (`EventType`)

`session_started`/`session_ended`, `page_viewed`, `tool_opened`/`tool_started`/
`tool_completed`/`tool_failed`, `file_uploaded`/`file_downloaded`,
`search_performed`/`search_result_clicked`, `theme_changed`, `language_changed`.

Список зеркалит `apps/api/src/api/analytics_events.py` — при добавлении типа править обе стороны.
