import type { AnalyticsClient } from './types';

/**
 * Вешает глобальные обработчики ошибок окна, чтобы непойманные ошибки и
 * unhandled promise rejections долетали в error_logs.
 */
export const attachGlobalErrorHandlers = (client: AnalyticsClient): void => {
  if (typeof window === 'undefined') return;

  window.addEventListener('error', (event) => {
    const error = event.error instanceof Error ? event.error : new Error(event.message);
    client.trackError(error, {
      type: 'window.error',
      filename: event.filename,
      line: event.lineno,
      col: event.colno,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
    client.trackError(error, { type: 'unhandledrejection' });
  });
};
