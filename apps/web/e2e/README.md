# E2E-тесты (Playwright)

Браузеры: Chromium и WebKit (для macOS-сценариев). Конфиг — `../playwright.config.ts`.

## Запуск

```bash
npx playwright install chromium webkit   # один раз — скачать браузеры
npm run e2e -w apps/web                   # все проекты (chromium + webkit)
npm run e2e -w apps/web -- --project=chromium   # только chromium
```

`webServer` в конфиге сам поднимает dev-сервер (`npm run dev`) на :5173 и переиспользует уже запущенный (`reuseExistingServer`).

## Как добавлять E2E

- Тесты — в `e2e/tests/*.spec.ts`, импорт `{ test, expect } from '@playwright/test'`.
- Селекторы — по ролям/тексту (`getByRole`, `getByLabel`), не по CSS-классам.
- Никаких `sleep` — только авто-ожидания Playwright (`expect(...).toBeVisible()` и т.п.).
- E2E — только для сквозных пользовательских сценариев. Логику компонентов тестируем
  юнит/интеграционно (Vitest + MSW), не дублируем в E2E (см. `docs/conventions/testing.md`).
