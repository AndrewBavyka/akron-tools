import type { AnalyticsEvent } from './types';

const RETRY_KEY = 'bt.analytics.retry';
const MAX_RETRY_STORED = 200;

/**
 * Очередь событий в памяти + персистентный retry-буфер в localStorage.
 *
 * Непролитые из-за сетевой ошибки батчи складываются в localStorage и до-сылаются
 * при следующем flush (в т.ч. после перезагрузки страницы).
 */
export class EventQueue {
  private items: AnalyticsEvent[] = [];

  enqueue(event: AnalyticsEvent): void {
    this.items.push(event);
  }

  size(): number {
    return this.items.length;
  }

  /** Забирает до `max` событий (включая ранее сохранённые в retry-буфере). */
  drain(max: number): AnalyticsEvent[] {
    const stored = this.loadRetry();
    const all = [...stored, ...this.items];
    this.items = [];
    this.clearRetry();
    return all.slice(0, max);
  }

  /** Сохраняет батч обратно (после неудачной отправки) для повторной попытки. */
  saveForRetry(events: AnalyticsEvent[]): void {
    try {
      const stored = this.loadRetry();
      const merged = [...stored, ...events].slice(-MAX_RETRY_STORED);
      localStorage.setItem(RETRY_KEY, JSON.stringify(merged));
    } catch {
      // localStorage недоступен — события теряются, это допустимо для аналитики.
    }
  }

  private loadRetry(): AnalyticsEvent[] {
    try {
      const raw = localStorage.getItem(RETRY_KEY);
      return raw ? (JSON.parse(raw) as AnalyticsEvent[]) : [];
    } catch {
      return [];
    }
  }

  private clearRetry(): void {
    try {
      localStorage.removeItem(RETRY_KEY);
    } catch {
      // игнорируем
    }
  }
}
