/**
 * Определение среды выполнения: браузер или Tauri.
 * Код инструментов использует это, чтобы не зависеть от среды.
 */

/** В Tauri рантайм инжектит `__TAURI_INTERNALS__` в window. */
export const isTauri = (): boolean =>
  typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

export type Platform = 'windows' | 'macos' | 'web';

/**
 * Платформа выполнения. Вне Tauri — всегда `web`.
 * Целевые десктоп-платформы — только Windows и macOS, поэтому всё, что не macOS,
 * считаем windows (Linux-десктоп не поддерживаем).
 */
export const getPlatform = async (): Promise<Platform> => {
  if (!isTauri()) return 'web';
  const { platform } = await import('@tauri-apps/plugin-os');
  return platform() === 'macos' ? 'macos' : 'windows';
};
