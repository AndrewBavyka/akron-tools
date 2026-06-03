import { setupWorker } from 'msw/browser';

import { handlers } from './handlers';

/**
 * MSW Service Worker для браузера (опционально, для dev-моков).
 * Требует `npx msw init public/` для генерации mockServiceWorker.js.
 */
export const worker = setupWorker(...handlers);
