# @browserytools/web

Веб-приложение холдинговых инструментов: **Vite + React 19 + TypeScript (strict) + HeroUI v3 + Tailwind 4 + i18n (RU/EN) + TanStack Router**.

## Команды

```bash
npm run dev -w apps/web        # dev-сервер: http://localhost:5173
npm run build -w apps/web      # продакшн-сборка в dist/
npm run preview -w apps/web    # предпросмотр собранного приложения
npm run typecheck -w apps/web  # проверка типов
npm run lint -w apps/web       # ESLint
```

## Особенности

- **UI — только HeroUI v3** (`@heroui/react` и `@heroui/styles`). Никаких альтернативных UI-библиотек и самописных примитивов (см. CLAUDE.md).
- **Тема** (светлая/тёмная) и **язык** (RU/EN) сохраняются в `localStorage`. В HeroUI v3 нет провайдера темы — ей управляет `src/lib/theme.ts` (класс `dark` и атрибут `data-theme` на `<html>`); локалью React Aria управляет `I18nProvider`, синхронизированный с i18next.
- **env** валидируется через zod (`src/lib/env.ts`); приложение запускается и без `.env` (значения по умолчанию). Шаблон — в `.env.example`.
- Все ресурсы локальные (шрифты, иконки, изображения), без CDN — закрытый контур.

> Каркас. Реестр инструментов, обращения к бэкенду и конкретные утилиты появятся в следующих задачах.
