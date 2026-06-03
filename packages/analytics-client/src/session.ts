const SESSION_KEY = 'bt.analytics.session';

/**
 * Возвращает session_id, создавая его при первом обращении.
 *
 * Хранится в localStorage (НЕ в cookie — анти-паттерн ТЗ: cookie уходит на сервер
 * автоматически, localStorage — нет). UUID через crypto.randomUUID().
 */
export const getOrCreateSessionId = (): string => {
  try {
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(SESSION_KEY, id);
    return id;
  } catch {
    // localStorage недоступен (приватный режим/SSR) — разовая сессия в памяти.
    return crypto.randomUUID();
  }
};
