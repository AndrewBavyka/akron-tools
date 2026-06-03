import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Analytics } from '../client';
import type { AnalyticsConfig } from '../types';

const config: AnalyticsConfig = {
  apiBaseUrl: 'http://localhost:8000',
  platform: 'web',
  batchSize: 3,
  flushIntervalMs: 1_000_000, // фактически отключаем авто-таймер в тестах
};

const lastFetchBody = (fetchMock: ReturnType<typeof vi.fn>, callIndex = 0): unknown => {
  const call = fetchMock.mock.calls[callIndex];
  return JSON.parse((call?.[1] as RequestInit).body as string);
};

describe('Analytics client', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let client: Analytics;

  beforeEach(() => {
    localStorage.clear();
    fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
    client = new Analytics(config);
  });

  afterEach(() => {
    client.stop();
    vi.unstubAllGlobals();
  });

  it('не шлёт, пока очередь меньше batchSize', () => {
    client.track('page_viewed', { metadata: { path: '/' } });
    client.track('page_viewed', { metadata: { path: '/a' } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('флашит при достижении batchSize', () => {
    client.track('page_viewed');
    client.track('page_viewed');
    client.track('page_viewed'); // 3-й → flush
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = lastFetchBody(fetchMock) as { events: unknown[] };
    expect(body.events).toHaveLength(3);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8000/api/v1/analytics/events');
  });

  it('обогащает событие session_id, platform, timestamp', () => {
    client.track('tool_opened', { tool_slug: 'pdf-merge' });
    client.flush();
    const body = lastFetchBody(fetchMock) as { events: Record<string, unknown>[] };
    const ev = body.events[0]!;
    expect(ev.type).toBe('tool_opened');
    expect(ev.tool_slug).toBe('pdf-merge');
    expect(typeof ev.session_id).toBe('string');
    expect(ev.platform).toBe('web');
    expect(typeof ev.timestamp).toBe('string');
  });

  it('session_id переиспользуется (persist в localStorage)', () => {
    client.track('session_started');
    client.flush();
    const first = (lastFetchBody(fetchMock) as { events: Record<string, unknown>[] }).events[0]!
      .session_id;

    const client2 = new Analytics(config);
    client2.track('session_started');
    client2.flush();
    const second = (lastFetchBody(fetchMock, 1) as { events: Record<string, unknown>[] }).events[0]!
      .session_id;
    client2.stop();

    expect(first).toBe(second);
  });

  it('trackError шлёт сразу на /errors, без батча', () => {
    client.trackError(new Error('boom'), { tool_slug: 'pdf-merge' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:8000/api/v1/analytics/errors');
    const body = lastFetchBody(fetchMock) as Record<string, unknown>;
    expect(body.source).toBe('frontend');
    expect(body.message).toBe('boom');
    expect((body.context as Record<string, unknown>).tool_slug).toBe('pdf-merge');
  });

  it('trackTool.complete считает duration_ms и success=true (без tool_opened)', () => {
    const tracker = client.trackTool('pdf-merge'); // tool_opened здесь НЕ эмитится (его шлёт роут)
    tracker.complete({ result_size_kb: 10 });
    client.flush();
    const body = lastFetchBody(fetchMock) as { events: Record<string, unknown>[] };
    expect(body.events.some((e) => e.type === 'tool_opened')).toBe(false);
    const completed = body.events.find((e) => e.type === 'tool_completed')!;
    expect(completed.success).toBe(true);
    expect(typeof completed.duration_ms).toBe('number');
  });

  it('при ошибке сети сохраняет батч в localStorage и до-сылает позже', async () => {
    fetchMock.mockRejectedValueOnce(new Error('network'));
    client.track('page_viewed');
    client.track('page_viewed');
    client.track('page_viewed'); // flush #1 — упадёт
    await Promise.resolve();
    await Promise.resolve();

    // Следующий flush должен дослать сохранённые события.
    fetchMock.mockResolvedValue({ ok: true });
    client.track('page_viewed');
    client.flush();

    const resent = lastFetchBody(fetchMock, 1) as { events: unknown[] };
    expect(resent.events.length).toBeGreaterThanOrEqual(4);
  });
});
