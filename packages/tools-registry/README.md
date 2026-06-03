# @browserytools/tools-registry

Реестр инструментов — **единственный источник метаданных** о каждом инструменте
(slug, категория, названия/описания на RU+EN, иконка, теги, флаги). На нём строятся
главная страница, сайдбар, поиск и command palette.

В пакете **только метаданные**: никакой бизнес-логики, импортов React/компонентов и
обращений к рантайму. Логику инструмента содержит route-компонент в `apps/web`, а
тяжёлые операции — сервис в `apps/api`.

## Структура

```
src/
├── index.ts                 публичный API
├── types.ts                 ToolManifest, ToolCategory, LocalizedString
├── registry.ts              getAllTools / getToolBySlug / getToolsByCategory / getCategoriesWithCounts
├── search.ts                searchTools (обёртка над fuse.js)
└── manifests/
    ├── index.ts             allManifests (агрегатор)
    └── documents/           манифесты по категориям
```

## Публичный API

```ts
import {
  getAllTools,
  getToolBySlug,
  getToolsByCategory,
  getCategoriesWithCounts,
  searchTools,
  type ToolManifest,
  type ToolCategory,
} from '@browserytools/tools-registry';
```

## Как добавить инструмент

1. Создай манифест `src/manifests/<category>/<slug>.ts` (экспортирует `ToolManifest`).
2. Добавь его в `src/manifests/index.ts` → `allManifests`.

Полный гайд (вместе с route-компонентом и бэкендом): `docs/architecture/adding-a-new-tool.md`.

## Пример манифеста

```ts
import type { ToolManifest } from '../../types';

export const pdfMergeManifest: ToolManifest = {
  slug: 'pdf-merge',
  category: 'documents',
  names: { ru: 'Объединить PDF', en: 'Merge PDF' },
  descriptions: { ru: 'Соединяет несколько PDF в один', en: 'Combines multiple PDFs into one' },
  icon: 'Combine', // имя из lucide-react, резолвится в apps/web/src/lib/icons.ts
  tags: ['pdf', 'merge', 'объединить'],
  requiresBackend: true,
  addedAt: '2026-06-03',
};
```
