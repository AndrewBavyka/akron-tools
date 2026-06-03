import { env } from './env';

/**
 * Тонкая обёртка над fetch с базовым URL из env.
 * Реальные вызовы появятся, когда будет бэкенд (задача 04) и сгенерированный
 * клиент в `@browserytools/api-client`. Пока — только основа.
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  const url = new URL(path, env.VITE_API_URL);
  return fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });
}
