import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { analytics } from '@/lib/analytics';
import { server } from '../../../tests/mocks/server';

const API = 'http://localhost:8000';

describe('analytics integration (apps/web)', () => {
  it('track + flush отправляет батч на /api/v1/analytics/events', async () => {
    const received: unknown[] = [];
    server.use(
      http.post(`${API}/api/v1/analytics/events`, async ({ request }) => {
        const body = (await request.json()) as { events: unknown[] };
        received.push(...body.events);
        return HttpResponse.json({ accepted: body.events.length }, { status: 202 });
      }),
    );

    analytics.track('tool_opened', { tool_slug: 'pdf-merge' });
    analytics.flush();

    // Ждём, пока fetch долетит до MSW.
    await new Promise((r) => setTimeout(r, 20));

    expect(received.length).toBeGreaterThanOrEqual(1);
    const ev = received.find(
      (e) => (e as Record<string, unknown>).type === 'tool_opened',
    ) as Record<string, unknown>;
    expect(ev.tool_slug).toBe('pdf-merge');
    expect(typeof ev.session_id).toBe('string');
    expect(ev.platform).toBe('web');
  });
});
