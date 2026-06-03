import { describe, expect, it } from 'vitest';

import { apiFetch } from '@/lib/api';

describe('apiFetch (MSW)', () => {
  it('делает запрос к base URL и получает замоканный ответ', async () => {
    const response = await apiFetch('/auth/me');

    expect(response.ok).toBe(true);
    const data = (await response.json()) as { email: string; name: string };
    expect(data.email).toBe('dev@local');
    expect(data.name).toBe('Dev User');
  });
});
