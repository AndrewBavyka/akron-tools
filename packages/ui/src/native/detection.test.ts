import { afterEach, describe, expect, it, vi } from 'vitest';

import { getPlatform, isTauri } from './detection';

type Mutable = Record<string, unknown>;

afterEach(() => {
  delete (window as unknown as Mutable).__TAURI_INTERNALS__;
  vi.resetModules();
  vi.restoreAllMocks();
});

describe('isTauri', () => {
  it('false в браузере (нет __TAURI_INTERNALS__)', () => {
    expect(isTauri()).toBe(false);
  });

  it('true когда рантайм инжектил __TAURI_INTERNALS__', () => {
    (window as unknown as Mutable).__TAURI_INTERNALS__ = {};
    expect(isTauri()).toBe(true);
  });
});

describe('getPlatform', () => {
  it('возвращает web вне Tauri', async () => {
    await expect(getPlatform()).resolves.toBe('web');
  });

  it('возвращает macos, когда plugin-os сообщает macos', async () => {
    (window as unknown as Mutable).__TAURI_INTERNALS__ = {};
    vi.doMock('@tauri-apps/plugin-os', () => ({ platform: () => 'macos' }));
    await expect(getPlatform()).resolves.toBe('macos');
  });

  it('возвращает windows для не-macos платформ', async () => {
    (window as unknown as Mutable).__TAURI_INTERNALS__ = {};
    vi.doMock('@tauri-apps/plugin-os', () => ({ platform: () => 'windows' }));
    await expect(getPlatform()).resolves.toBe('windows');
  });
});
