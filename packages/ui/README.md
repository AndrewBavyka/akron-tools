# @browserytools/ui

Переиспользуемый UI-каркас страниц-инструментов, собранный **только** из HeroUI v3 + Tailwind 4.
Никаких сторонних UI-библиотек и самописных примитивов — см. правила в корневом `CLAUDE.md`.

## Точки входа

- `@browserytools/ui` — компоненты и хуки каркаса (этот документ).
- `@browserytools/ui/native` — Tauri-обёртки (`saveFile`, `openFile`, `isTauri`, …), задача 03.

## Состав

### Компоненты

| Компонент           | Назначение                                                             |
| ------------------- | ---------------------------------------------------------------------- |
| `ToolLayout`        | Каркас страницы: breadcrumbs → заголовок → контент(+сайдбар) → похожие |
| `ToolHeader`        | Заголовок + описание + beta-метка из манифеста                         |
| `ToolSidebar`       | Опциональный сайдбар настроек инструмента                              |
| `ToolCard`          | Кликабельная карточка инструмента (ссылка со стилями HeroUI Card)      |
| `FileDropzone`      | Drag-and-drop загрузка (react-dropzone headless, визуал HeroUI)        |
| `FilePreview`       | Превью выбранного файла                                                |
| `JobProgress`       | Опрос статуса задачи + прогресс                                        |
| `ResultPanel`       | Результат: скачать / сбросить                                          |
| `ToolErrorBoundary` | Локальный ErrorBoundary вокруг инструмента                             |
| `CommandPalette`    | Палитра Cmd+K (Modal + SearchField + ListBox)                          |

### Хуки

- `useJob({ toolSlug, apiBaseUrl })` — end-to-end: upload → старт job → polling → результат.
- `useJobStatus({ jobId, apiBaseUrl })` — опрос `GET /api/v1/jobs/{id}`.
- `useFileValidation({ accept, maxSize, maxFiles })` — валидация файлов с i18n-ошибками.
- `useToolAnalytics(slug)` — заготовка трекинга (реальная реализация — задача 08).

### Утилиты

- `resolveIcon(name)` — имя из манифеста → компонент lucide-react.
- `pickLocalized(value, lng)` / `normalizeLanguage(lng)` — выбор RU/EN строки.
- `primitives` — re-export часто используемых HeroUI-компонентов.

## i18n

Компоненты используют namespace `tools` (и `navigation` для названий категорий) через
`react-i18next`. Хост-приложение (`apps/web`) регистрирует эти namespace и оборачивает дерево
в `I18nProvider`/`I18nextProvider` — пакет своего инстанса i18n не держит.

## Роутинг

UI-kit не зависит от конкретного роутера. Компоненты со ссылками принимают `linkComponent`
(контракт `ToolLinkProps`: `{ to, children, className?, 'aria-label'? }`); `apps/web` передаёт
`Link` из TanStack Router.

## Пример

```tsx
import { ToolLayout, FileDropzone, JobProgress, ResultPanel, useJob } from '@browserytools/ui';
import { Link } from '@tanstack/react-router';

const job = useJob({ toolSlug: 'pdf-merge', apiBaseUrl: API_URL });
// <ToolLayout manifest={manifest} linkComponent={Link}> … </ToolLayout>
```
