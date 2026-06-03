import { attachGlobalErrorHandlers } from '@browserytools/analytics-client';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/App';
import { analytics } from '@/lib/analytics';
import i18n from '@/lib/i18n';
import { router } from '@/router';
import { initTheme } from '@/lib/theme';
import '@/styles/globals.css';

initTheme();

// Аналитика: глобальные обработчики ошибок + старт сессии + смена языка + просмотры страниц.
attachGlobalErrorHandlers(analytics);
analytics.track('session_started');
i18n.on('languageChanged', (lng: string) => {
  analytics.track('language_changed', { metadata: { language: lng } });
});
router.subscribe('onResolved', ({ toLocation }) => {
  // Приватность: трекаем только pathname (без query — там могут быть параметры).
  analytics.track('page_viewed', { metadata: { path: toLocation.pathname } });
});

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Не найден корневой элемент #root');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
