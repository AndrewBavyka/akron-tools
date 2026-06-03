/**
 * Контроллер темы для Vite-приложения (в HeroUI v3 нет провайдера темы).
 * Тема задаётся классом `light`/`dark` и атрибутом `data-theme` на <html>.
 *
 * Модель: явный выбор пользователя ('light' | 'dark') хранится в localStorage.
 * Отсутствие записи означает «следовать системной теме».
 * Логика инициализации продублирована inline-скриптом в index.html (анти-FOUC).
 */

export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'bt.theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function getSystemTheme(): ResolvedTheme {
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

export function getStoredPreference(): ResolvedTheme | null {
  const value = localStorage.getItem(STORAGE_KEY);
  return value === 'light' || value === 'dark' ? value : null;
}

export function getResolvedTheme(): ResolvedTheme {
  return getStoredPreference() ?? getSystemTheme();
}

function applyTheme(theme: ResolvedTheme): void {
  const el = document.documentElement;
  el.classList.remove('light', 'dark');
  el.classList.add(theme);
  el.setAttribute('data-theme', theme);
}

/** Зафиксировать явный выбор пользователя и применить его. */
export function setThemePreference(theme: ResolvedTheme): void {
  localStorage.setItem(STORAGE_KEY, theme);
  applyTheme(theme);
}

/**
 * Применяет тему при старте и следит за сменой системной темы,
 * пока пользователь не зафиксировал свой выбор.
 */
export function initTheme(): void {
  applyTheme(getResolvedTheme());
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    if (getStoredPreference() === null) {
      applyTheme(getSystemTheme());
    }
  });
}
