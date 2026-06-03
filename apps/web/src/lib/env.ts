import { z } from 'zod';

/**
 * Схема переменных окружения (Vite пробрасывает только префикс VITE_).
 * Значения по умолчанию позволяют запускать приложение без .env-файлов.
 */
const envSchema = z.object({
  VITE_API_URL: z.url().default('http://localhost:8000'),
  VITE_APP_VERSION: z.string().default('0.0.0'),
});

const result = envSchema.safeParse(import.meta.env);

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `  - ${issue.path.join('.') || '(root)'}: ${issue.message}`)
    .join('\n');
  throw new Error(`Неверная конфигурация окружения (env):\n${details}`);
}

export const env = result.data;
export type Env = typeof env;
