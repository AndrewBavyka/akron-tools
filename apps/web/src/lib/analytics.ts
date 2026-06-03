import { createAnalytics, type Platform } from '@browserytools/analytics-client';
import { isTauri } from '@browserytools/ui/native';

import { env } from './env';

/**
 * Платформа для аналитики. Определяем синхронно (инициализация аналитики — на старте,
 * до рендера): вне Tauri — `web`; в Tauri различаем macOS/Windows по userAgent
 * (точный async `getPlatform()` из UI-kit здесь не нужен — нам хватает грубой метки).
 */
function detectPlatformSync(): Platform {
  if (!isTauri()) return 'web';
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
  return ua.includes('mac') ? 'macos' : 'windows';
}

/** Singleton клиента аналитики приложения. */
export const analytics = createAnalytics({
  apiBaseUrl: env.VITE_API_URL,
  platform: detectPlatformSync(),
});
