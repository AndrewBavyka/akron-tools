# Задача 07: Реестр инструментов и shared UI-kit

## Цель

Создать **критически важный паттерн** для всего проекта: реестр инструментов и переиспользуемый UI-каркас для страниц-инструментов. После этой задачи добавление 50-го инструмента стоит ~1 манифест + 1 компонент + 1 сервис.

## Контекст

- Frontend, Backend, инфраструктура и тесты уже готовы
- На главной странице пока временный массив категорий — заменим на реестр
- **HeroUI v3 — единственный источник UI-компонентов**

## Что должно появиться

### packages/tools-registry — реестр

```
packages/tools-registry/
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── index.ts                 (публичный API)
│   ├── types.ts                 (ToolManifest, ToolCategory, etc.)
│   ├── registry.ts              (registry-объект + функции поиска)
│   ├── search.ts                (fuse.js-обёртка)
│   └── manifests/
│       ├── index.ts             (агрегатор всех манифестов)
│       └── documents/
│           ├── pdf-merge.ts     (заглушки — пока без логики)
│           ├── pdf-split.ts
│           ├── pdf-compress.ts
│           ├── pdf-rotate.ts
│           └── pdf-to-jpg.ts
└── tests/
    └── registry.test.ts
```

### packages/ui — UI-каркас

```
packages/ui/
├── package.json
├── tsconfig.json
├── README.md
├── src/
│   ├── index.ts
│   ├── components/
│   │   ├── ToolLayout/
│   │   │   ├── index.ts
│   │   │   ├── ToolLayout.tsx       (breadcrumbs, заголовок, контент, сайдбар)
│   │   │   ├── ToolHeader.tsx
│   │   │   └── ToolSidebar.tsx
│   │   ├── FileDropzone/
│   │   │   ├── index.ts
│   │   │   ├── FileDropzone.tsx     (drag-drop загрузка)
│   │   │   ├── FilePreview.tsx
│   │   │   └── useFileValidation.ts
│   │   ├── JobProgress/
│   │   │   ├── index.ts
│   │   │   ├── JobProgress.tsx      (polling статуса)
│   │   │   └── useJobStatus.ts
│   │   ├── ResultPanel/
│   │   │   ├── index.ts
│   │   │   └── ResultPanel.tsx      (download, share, reset)
│   │   ├── ToolErrorBoundary/
│   │   │   ├── index.ts
│   │   │   └── ToolErrorBoundary.tsx
│   │   └── CommandPalette/
│   │       ├── index.ts
│   │       └── CommandPalette.tsx   (Cmd+K поиск)
│   ├── hooks/
│   │   ├── index.ts
│   │   ├── useJob.ts                (старт + опрос статуса + результат)
│   │   ├── useFileUpload.ts         (upload в API)
│   │   └── useToolAnalytics.ts      (заготовка, пока stub)
│   ├── native/                      (уже создано в задаче Tauri)
│   └── primitives/
│       └── index.ts                 (re-export часто используемых HeroUI компонентов)
└── tests/
    └── ...
```

### apps/web интеграция

```
apps/web/src/
├── routes/
│   ├── index.tsx                    (главная — читает реестр)
│   └── tools/
│       └── $slug.tsx                (динамический роут по slug)
├── components/
│   └── AppShell/
│       └── Sidebar.tsx              (обновлён: берёт категории из реестра)
└── lib/
    └── tools.ts                     (helpers вокруг реестра + lazy импорт компонентов)
```

## Технические требования

### Types (packages/tools-registry/src/types.ts)

```typescript
export type ToolCategory =
  | "documents"
  | "images"
  | "video"
  | "audio"
  | "text"
  | "data"
  | "dev"
  | "design"
  | "math"
  | "productivity"
  | "ai";

export interface LocalizedString {
  ru: string;
  en: string;
}

export interface ToolManifest {
  /** Уникальный slug для URL: pdf-merge */
  slug: string;
  
  /** Категория для группировки на главной */
  category: ToolCategory;
  
  /** Названия */
  names: LocalizedString;
  
  /** Короткое описание для карточки */
  descriptions: LocalizedString;
  
  /** Длинное описание для страницы (опц.) */
  longDescriptions?: LocalizedString;
  
  /** Имя иконки из lucide-react */
  icon: string;
  
  /** Теги для поиска (в обоих языках) */
  tags: string[];
  
  /** Нужен ли бэкенд для работы */
  requiresBackend: boolean;
  
  /** Beta-функционал — показывается с пометкой */
  beta?: boolean;
  
  /** Скрытый — есть в реестре но не на главной */
  hidden?: boolean;
  
  /** Когда добавлен — для секции "Новое" */
  addedAt: string; // ISO date
}
```

### Манифесты — пример

```typescript
// packages/tools-registry/src/manifests/documents/pdf-merge.ts
import type { ToolManifest } from "../../types";

export const pdfMergeManifest: ToolManifest = {
  slug: "pdf-merge",
  category: "documents",
  names: {
    ru: "Объединить PDF",
    en: "Merge PDF",
  },
  descriptions: {
    ru: "Соединяет несколько PDF-файлов в один",
    en: "Combines multiple PDF files into one",
  },
  icon: "Files",
  tags: ["pdf", "merge", "combine", "объединить", "слить"],
  requiresBackend: true,
  addedAt: "2026-01-01",
};
```

Создай заглушки для **5 PDF-инструментов** в documents/ — реальную логику добавит Phase 2.

### Registry API (packages/tools-registry/src/registry.ts)

```typescript
import Fuse from "fuse.js";
import type { ToolManifest, ToolCategory } from "./types";
import { allManifests } from "./manifests";

export const getAllTools = (): ToolManifest[] => 
  allManifests.filter(t => !t.hidden);

export const getToolBySlug = (slug: string): ToolManifest | undefined =>
  allManifests.find(t => t.slug === slug);

export const getToolsByCategory = (cat: ToolCategory): ToolManifest[] =>
  getAllTools().filter(t => t.category === cat);

export const getCategoriesWithCounts = (): Array<{ category: ToolCategory; count: number }> => {
  // ...
};

const fuse = new Fuse(allManifests, {
  keys: ["names.ru", "names.en", "descriptions.ru", "descriptions.en", "tags"],
  threshold: 0.3,
  includeScore: true,
});

export const searchTools = (query: string): ToolManifest[] => {
  if (!query.trim()) return [];
  return fuse.search(query).map(r => r.item);
};
```

### ToolLayout (главный компонент)

```typescript
// packages/ui/src/components/ToolLayout/ToolLayout.tsx
import { Breadcrumbs, BreadcrumbItem } from "@heroui/react";
import type { ToolManifest } from "@browserytools/tools-registry";

interface ToolLayoutProps {
  manifest: ToolManifest;
  children: React.ReactNode;
  /** Опциональный сайдбар с настройками */
  sidebar?: React.ReactNode;
}

export const ToolLayout = ({ manifest, children, sidebar }: ToolLayoutProps) => {
  // HeroUI Breadcrumbs: Главная > Категория > Этот инструмент
  // Заголовок + описание из манифеста (i18n)
  // Сетка: основной контент + (опц.) сайдбар
  // Внизу — секция "Похожие инструменты" из той же категории
};
```

Использует **только HeroUI компоненты**: `Breadcrumbs`, `Card`, `Divider`, `Chip` (для beta-меток).

### FileDropzone

Компонент drag-and-drop загрузки файлов:
- Использует HeroUI `Card` как корневой контейнер с состояниями
- `react-dropzone` для drag-and-drop поведения (это headless-библиотека, не UI — ОК использовать)
- Превью загруженных файлов через HeroUI `Card` + кастомные иконки
- Лимиты: max size, max count, allowed types — через props
- Локализованные сообщения об ошибках
- Прогресс upload через HeroUI `Progress`

```typescript
interface FileDropzoneProps {
  accept: string[];           // ['.pdf', '.docx']
  maxSize?: number;           // байты, default 100MB
  maxFiles?: number;          // default 1
  onFilesSelected: (files: File[]) => void;
  loading?: boolean;
  error?: string;
}
```

### JobProgress

Компонент опроса статуса задачи:
- Принимает `jobId`
- Опрашивает `GET /api/v1/jobs/{id}` каждые 1-2 сек (можно конфигурируемо)
- Показывает HeroUI `Progress` или `CircularProgress`
- Отображает фазу (если бэк сообщает)
- Кнопка отмены (для будущего)
- При завершении вызывает `onComplete(result)`

### useJob hook (packages/ui/src/hooks/useJob.ts)

```typescript
interface UseJobOptions {
  toolSlug: string;
  apiBaseUrl: string;
}

interface UseJobReturn {
  state: "idle" | "uploading" | "running" | "success" | "error";
  jobId?: string;
  progress?: number;
  result?: { downloadUrl: string; filename: string };
  error?: { code: string; message: string };
  
  start: (files: File[], options?: Record<string, unknown>) => Promise<void>;
  reset: () => void;
}

export const useJob = (opts: UseJobOptions): UseJobReturn => {
  // 1. start: загружает файлы, дёргает /api/v1/tools/{slug}/start
  // 2. сохраняет job_id
  // 3. polls /api/v1/jobs/{job_id} каждые 1.5 сек
  // 4. при success — забирает presigned URL
  // 5. интегрирован с useToolAnalytics (заготовка для задачи аналитики)
};
```

### Главная страница (apps/web/src/routes/index.tsx)

Теперь читает реестр:
- HeroUI `Input` со встроенным поиском, вызывает `searchTools()`
- Если есть query — показывает результаты поиска как карточки
- Если query пустой — показывает категории:
  - Заголовок категории + счётчик
  - Сетка `Card`-ов инструментов
- Каждая карточка → ссылка на `/tools/{slug}`

### Динамический роут (apps/web/src/routes/tools/$slug.tsx)

```typescript
import { lazy, Suspense } from "react";
import { useParams } from "...";
import { getToolBySlug } from "@browserytools/tools-registry";
import { ToolLayout } from "@browserytools/ui";

// Регистр инструментов → компонент (lazy)
const toolComponents = {
  "pdf-merge": lazy(() => import("@/tools/pdf-merge")),
  "pdf-split": lazy(() => import("@/tools/pdf-split")),
  // ... остальные
};

export const ToolPage = () => {
  const { slug } = useParams();
  const manifest = getToolBySlug(slug);
  
  if (!manifest) return <NotFound />;
  
  const Component = toolComponents[slug];
  if (!Component) return <ComingSoon manifest={manifest} />;
  
  return (
    <ToolLayout manifest={manifest}>
      <Suspense fallback={<HeroUISpinner />}>
        <Component />
      </Suspense>
    </ToolLayout>
  );
};
```

Создай заглушки в `apps/web/src/tools/pdf-merge.tsx` и других — пока просто "Coming soon" блок.

### CommandPalette (Cmd+K)

- Открывается по Cmd+K / Ctrl+K
- Использует HeroUI `Modal` + `Input` + `Listbox`
- Ищет через `searchTools()`
- Клавиатурная навигация (стрелки, Enter)
- Если в HeroUI v3 нет компонента command palette из коробки — **собирай из Modal/Input/Listbox**, не тащи `cmdk` библиотеку

### Документация — паттерн добавления инструмента

Создай `docs/architecture/adding-a-new-tool.md`:

```markdown
# Как добавить новый инструмент

## TL;DR
Чтобы добавить новый инструмент нужно:
1. Создать манифест в `packages/tools-registry/src/manifests/<category>/<slug>.ts`
2. Зарегистрировать в `packages/tools-registry/src/manifests/index.ts`
3. Создать компонент в `apps/web/src/tools/<slug>.tsx`
4. Добавить ленивый импорт в `apps/web/src/routes/tools/$slug.tsx`
5. (Если requiresBackend) Создать сервис в `apps/api/src/api/services/<category>/<slug>.py`
6. (Если requiresBackend) Создать роутер-эндпоинт
7. Написать тесты

## Пример: пошагово

[Реальный пример с кодом каждого шага]
```

## Definition of Done

- [ ] Главная страница показывает категории и инструменты из реестра
- [ ] Cmd+K открывает command palette, поиск работает на двух языках
- [ ] Клик по инструменту открывает `/tools/{slug}` с заглушкой "Coming soon"
- [ ] ToolLayout рендерится с breadcrumbs, заголовком, описанием
- [ ] FileDropzone принимает файлы через drag-drop и клик
- [ ] FileDropzone валидирует размер и тип, показывает ошибки
- [ ] JobProgress компонент рендерится (mock backend для демонстрации)
- [ ] useJob hook работает end-to-end через demo-эндпоинт
- [ ] Все компоненты используют **только HeroUI v3** — никаких других UI-либ
- [ ] Storybook (или хотя бы demo-страница) показывает все компоненты UI-kit'а
- [ ] Unit-тесты на registry и UI-компоненты
- [ ] `npm run lint`, `typecheck`, `test` зелёные
- [ ] docs/architecture/adding-a-new-tool.md с реальным примером
- [ ] 5 манифестов-заглушек для PDF-инструментов
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не подключай `cmdk` или другие command-palette либы — собирай из HeroUI
- ❌ Не используй стороннюю drag-and-drop UI — `react-dropzone` headless ок, но визуал на HeroUI
- ❌ Не хардкодь иконки — через `icon` поле манифеста и lucide-react
- ❌ Не клади бизнес-логику в реестр — только метаданные
- ❌ Не делай реестр глобальным window-объектом
- ❌ Не используй inline стили — Tailwind utility-классы

## Если возникает вопрос про HeroUI

**Перед тем как искать обходные пути:**

1. Проверь документацию HeroUI v3
2. Если компонента нет — **остановись и сформулируй вопрос разработчику**:
   ```
   Нужен компонент: <description>
   В HeroUI v3 не нашёл, ближайшее: <existing component>
   Варианты:
   1. Использовать <X> с кастомизацией (минусы: ...)
   2. Скомпоновать из <A>+<B> (минусы: ...)
   3. Минимальный кастом (минусы: ...)
   Что выбираешь?
   ```

## Когда задача готова

1. Демо: главная → поиск → клик → страница инструмента → drag-drop файла → progress
2. Демо Cmd+K
3. Демо обеих тем и языков
4. Покажи структуру реестра и пример манифеста
5. Обнови CLAUDE.md и PROGRESS.md
6. **Стоп** — жди review
