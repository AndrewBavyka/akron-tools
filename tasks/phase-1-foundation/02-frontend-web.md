# Задача 02: Frontend каркас (apps/web)

## Цель

Создать рабочее React-приложение на Vite с HeroUI v3, Tailwind 4, i18n и роутингом. После этой задачи запускается `npm run dev -w apps/web`, открывается layout с переключателем темы и языка, есть заглушка главной страницы.

## Контекст

- Монорепо уже настроено (см. CLAUDE.md, раздел "Что готово")
- Используем **ИСКЛЮЧИТЕЛЬНО HeroUI v3** для UI-компонентов
- Если в HeroUI нужного компонента нет — **остановись и спроси разработчика**, не тащи альтернативы

## Что должно появиться

```
apps/web/
├── package.json
├── tsconfig.json              (extends ../../tsconfig.base.json)
├── tsconfig.node.json         (для vite.config)
├── vite.config.ts
├── tailwind.config.ts         (если нужен в TW 4) или прямо в CSS
├── postcss.config.mjs
├── index.html
├── README.md
├── public/
│   └── favicon.svg            (заглушка)
├── src/
│   ├── main.tsx               (точка входа)
│   ├── App.tsx                (root layout)
│   ├── styles/
│   │   └── globals.css        (Tailwind 4 import + HeroUI theme + reset)
│   ├── routes/                (или router.tsx, см. ниже)
│   │   ├── _root.tsx          (layout с sidebar + header)
│   │   ├── index.tsx          (главная страница со списком категорий-заглушек)
│   │   └── not-found.tsx
│   ├── components/
│   │   ├── AppShell/
│   │   │   ├── index.ts
│   │   │   ├── AppShell.tsx
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── ThemeToggle.tsx
│   │   ├── LanguageSwitch/
│   │   │   ├── index.ts
│   │   │   └── LanguageSwitch.tsx
│   │   └── ErrorBoundary/
│   │       ├── index.ts
│   │       └── ErrorBoundary.tsx
│   ├── lib/
│   │   ├── api.ts             (обёртка fetch с базовым URL)
│   │   ├── env.ts             (валидация env через zod)
│   │   └── i18n.ts            (конфиг i18next)
│   ├── locales/
│   │   ├── ru/
│   │   │   ├── common.json
│   │   │   ├── navigation.json
│   │   │   └── home.json
│   │   └── en/
│   │       ├── common.json
│   │       ├── navigation.json
│   │       └── home.json
│   └── providers/
│       ├── index.tsx           (композиция всех провайдеров)
│       └── HeroUIProvider.tsx  (с настройкой темы)
├── .env.example
└── .env.development            (для dev, в .gitignore — но example закоммитить)
```

## Технические требования

### Stack
- **Vite** 6.x (или 5.x если 6 ещё нестабилен — проверь)
- **React** 19.x
- **TypeScript** strict
- **HeroUI v3** (`@heroui/react`) + `@heroui/theme`
- **Tailwind CSS 4** (новый @import синтаксис, без tailwind.config.js если возможно)
- **i18next** + `react-i18next` + `i18next-browser-languagedetector`
- **Роутинг:** выбери между **TanStack Router** и **React Router v7**. Обоснуй выбор в комментарии в коде. По умолчанию рекомендую **TanStack Router** (типобезопасный, хорошо с code-splitting), но если команда не знакома — Router v7 проще
- **Валидация env:** `zod`
- **State:** пока не нужен — будет в задаче UI-kit. **Не подключай** Redux/Zustand/Jotai сейчас

### Зависимости
Pin точные версии. Минимальный список:
- `react`, `react-dom`
- `@heroui/react`, `@heroui/theme`, `framer-motion` (peer dep HeroUI)
- `tailwindcss`, `@tailwindcss/vite` (для TW 4)
- `i18next`, `react-i18next`, `i18next-browser-languagedetector`
- `@tanstack/react-router` ИЛИ `react-router` (выбери)
- `zod`
- `lucide-react` (иконки — HeroUI рекомендует именно их)

Dev-зависимости:
- `vite`, `@vitejs/plugin-react`
- `@types/react`, `@types/react-dom`

### Vite config
- Alias `@/` → `./src/`
- Plugin: React + Tailwind 4
- Dev server на порту `5173`, host `localhost`
- Build target `es2022`

### Tailwind 4 + HeroUI интеграция
В `src/styles/globals.css`:
```css
@import "tailwindcss";
@plugin "@heroui/theme";
@source "../../../packages/ui/src/**/*.{ts,tsx}";
@source "./src/**/*.{ts,tsx}";

/* HeroUI темы через CSS variables — настрой светлую и тёмную */
```

### Тема HeroUI
Настрой две темы (light/dark) через HeroUIProvider. По умолчанию — следовать системной. Сохранение выбора пользователя — в localStorage.

### i18n
- Языки: `ru` (по умолчанию), `en`
- Namespace'ы: `common`, `navigation`, `home`. По мере роста проекта будем добавлять
- Определение языка: localStorage → navigator → fallback ru
- Все user-facing строки идут через `useTranslation` и `t()`

### env.ts через zod
```typescript
import { z } from "zod";

const envSchema = z.object({
  VITE_API_URL: z.string().url().default("http://localhost:8000"),
  VITE_APP_VERSION: z.string().default("0.0.0"),
});

export const env = envSchema.parse(import.meta.env);
```
Если env невалиден — приложение должно фейлиться на старте с понятным сообщением.

### AppShell layout
Используй компоненты HeroUI:
- `Navbar` для верхнего header'а (с логотипом-заглушкой, ThemeToggle, LanguageSwitch, заглушкой профиля)
- `Listbox` или собственная компоновка `Card` для sidebar с категориями
- Основной контент — `<main>` с `<Outlet />` (роутер)

Sidebar пока показывает захардкоженные категории (Документы, Изображения, Видео, Текст, Данные, Дизайн, AI). Эти данные потом возьмём из реестра — пока **временный массив в `Sidebar.tsx`** с TODO-комментарием.

### Главная страница (index.tsx)
- Приветствие: `t('home.welcome')`
- Поисковая строка (HeroUI `Input` с иконкой `Search`) — пока не работает, только UI
- Сетка категорий: `Card` для каждой с иконкой и счётчиком "0 инструментов"
- Под катой — секция "Скоро будут инструменты"

### ErrorBoundary
React 19 ErrorBoundary через class component (или библиотечный, но не тащи `react-error-boundary` если хватает своего). Показывает HeroUI `Card` с ошибкой и кнопкой "Перезагрузить". Логирование ошибок — пока в console.error (модуль аналитики появится позже).

### Поддержка темы и языка
- Кнопка переключения темы в шапке (HeroUI `Switch` с иконками)
- Селектор языка (HeroUI `Dropdown` с флагами или `Select`)
- Оба сохраняют выбор в localStorage

## Что НЕ входит в эту задачу

- ❌ Реальное общение с бэкендом — бэкенда ещё нет
- ❌ Реестр инструментов — отдельная задача
- ❌ Авторизация
- ❌ Аналитика и логирование ошибок (только console.error)
- ❌ Tauri-обёртка
- ❌ Конкретные инструменты — каркас, не функциональность

## Definition of Done

- [ ] `npm install` чистый
- [ ] `npm run dev -w apps/web` запускает приложение на `http://localhost:5173`
- [ ] Открывается главная с приветствием, поиском и сеткой категорий
- [ ] Переключение темы (светлая/тёмная) работает, сохраняется
- [ ] Переключение языка (RU/EN) работает, сохраняется, все строки переводятся
- [ ] При ошибке в коде показывается ErrorBoundary, а не белый экран
- [ ] `npm run lint -w apps/web` зелёный
- [ ] `npm run typecheck -w apps/web` зелёный
- [ ] `npm run build -w apps/web` создаёт `dist/` без ошибок
- [ ] Билд работает: `npx serve apps/web/dist` показывает рабочее приложение
- [ ] Все шрифты, иконки, изображения — локальные, без CDN (закрытый контур!)
- [ ] Lighthouse Accessibility score >= 95 на главной
- [ ] CLAUDE.md обновлён в "Что готово"
- [ ] PROGRESS.md обновлён

## Анти-паттерны (НЕ делать)

- ❌ Не используй shadcn, Radix, MUI, Mantine, Ant Design — **только HeroUI**
- ❌ Не пиши свой `<Button>` — импортируй из HeroUI
- ❌ Не хардкодь строки на русском в JSX — всё через `t()`
- ❌ Не тащи `axios` если хватает fetch
- ❌ Не тащи `moment.js` — если нужны даты, используй `date-fns`
- ❌ Не подключай шрифты с Google Fonts напрямую — у нас закрытый контур, шрифты локально

## Если в HeroUI v3 чего-то не хватает

**Остановись и сформулируй разработчику:**

```
Не нашёл в HeroUI v3 компонент для X.

Варианты, которые я вижу:
1. Скомпоновать из A + B + C (минусы: ...)
2. Использовать HeroUI Y с кастомным контентом (минусы: ...)
3. Сделать минимальный кастом на Tailwind (минусы: ...)

Что выбираешь?
```

Не принимай решение сам.

## Когда задача готова

1. Покажи скриншот / описание главной страницы в обеих темах и языках
2. Покажи вывод lint/typecheck/build
3. Обнови CLAUDE.md и PROGRESS.md
4. **Стоп** — жди review
