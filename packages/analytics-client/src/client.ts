import { EventQueue } from './queue';
import { getOrCreateSessionId } from './session';
import type {
  AnalyticsClient,
  AnalyticsConfig,
  AnalyticsEvent,
  EventMetadata,
  EventProps,
  EventType,
  ToolTracker,
} from './types';

const DEFAULT_BATCH_SIZE = 20;
const DEFAULT_FLUSH_INTERVAL_MS = 5000;
const MAX_BATCH = 100; // совпадает с лимитом бэкенда

/**
 * Клиент аналитики: батчит события и шлёт на `/api/v1/analytics/events`,
 * ошибки — сразу на `/api/v1/analytics/errors`. На скрытии вкладки использует
 * sendBeacon (доставка при закрытии). Без облачных SaaS.
 */
export class Analytics implements AnalyticsClient {
  private readonly queue = new EventQueue();
  private readonly sessionId: string;
  private readonly eventsUrl: string;
  private readonly errorsUrl: string;
  private readonly batchSize: number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly config: AnalyticsConfig) {
    this.sessionId = getOrCreateSessionId();
    this.eventsUrl = new URL('/api/v1/analytics/events', config.apiBaseUrl).toString();
    this.errorsUrl = new URL('/api/v1/analytics/errors', config.apiBaseUrl).toString();
    this.batchSize = config.batchSize ?? DEFAULT_BATCH_SIZE;
    this.startFlushTimer(config.flushIntervalMs ?? DEFAULT_FLUSH_INTERVAL_MS);
    this.attachUnloadHandler();
  }

  track(type: EventType, props: EventProps = {}): void {
    const event: AnalyticsEvent = {
      type,
      session_id: this.sessionId,
      platform: this.config.platform,
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
      timestamp: new Date().toISOString(),
      ...props,
    };
    this.queue.enqueue(event);
    if (this.queue.size() >= this.batchSize) this.flush();
  }

  trackError(error: Error, context: Record<string, unknown> = {}): void {
    const body = JSON.stringify({
      source: 'frontend',
      level: 'error',
      message: error.message || String(error),
      stack: error.stack ?? null,
      context: {
        url: typeof window !== 'undefined' ? window.location.href : undefined,
        ...context,
      },
    });
    // Ошибки шлём сразу, без батча. Сбой отправки молча игнорируем (не зацикливаемся).
    void fetch(this.errorsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => undefined);
  }

  trackTool(slug: string): ToolTracker {
    // tool_opened эмитит роут при навигации (одна точка для stub и реальных инструментов),
    // поэтому здесь только засекаем время для duration_ms у started/completed/failed.
    const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const elapsed = (): number =>
      Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startTime);

    return {
      start: (metadata?: EventMetadata) =>
        this.track('tool_started', { tool_slug: slug, ...(metadata ? { metadata } : {}) }),
      complete: (metadata?: EventMetadata) =>
        this.track('tool_completed', {
          tool_slug: slug,
          duration_ms: elapsed(),
          success: true,
          ...(metadata ? { metadata } : {}),
        }),
      fail: (errorCode: string) =>
        this.track('tool_failed', {
          tool_slug: slug,
          duration_ms: elapsed(),
          success: false,
          metadata: { error_code: errorCode },
        }),
    };
  }

  flush(): void {
    const batch = this.queue.drain(MAX_BATCH);
    if (batch.length === 0) return;
    const payload = JSON.stringify({ events: batch });

    // Вкладка скрывается/закрывается → sendBeacon (надёжная доставка без блокировки).
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      const ok = this.sendBeacon(payload);
      if (!ok) this.queue.saveForRetry(batch);
      return;
    }

    void fetch(this.eventsUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    })
      .then((res) => {
        if (!res.ok) this.queue.saveForRetry(batch);
      })
      .catch(() => {
        this.queue.saveForRetry(batch);
      });
  }

  /** Останавливает таймер (для тестов/teardown). */
  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  private sendBeacon(payload: string): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
      return false;
    }
    return navigator.sendBeacon(this.eventsUrl, new Blob([payload], { type: 'application/json' }));
  }

  private startFlushTimer(intervalMs: number): void {
    if (typeof setInterval !== 'function') return;
    this.timer = setInterval(() => this.flush(), intervalMs);
  }

  private attachUnloadHandler(): void {
    if (typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.flush();
    });
  }
}
