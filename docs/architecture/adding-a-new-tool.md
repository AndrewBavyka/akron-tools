# Как добавить новый инструмент

Опорный паттерн проекта: инструмент = **манифест** (метаданные) + **route-компонент** (UI) +
по необходимости **бэкенд-сервис**. Реестр (`@browserytools/tools-registry`) и UI-каркас
(`@browserytools/ui`) дают всё остальное (главная, поиск, Cmd+K, ToolLayout, dropzone, прогресс).

## TL;DR

1. Создать манифест: `packages/tools-registry/src/manifests/<category>/<slug>.ts`.
2. Зарегистрировать его в `packages/tools-registry/src/manifests/index.ts`.
3. Создать route-компонент: `apps/web/src/tools/<slug>.tsx` (default-export).
4. Добавить ленивый импорт в `apps/web/src/lib/tools.ts` (`TOOL_COMPONENTS`).
5. _(если `requiresBackend`)_ создать сервис: `apps/api/src/api/services/<category>/<slug>.py`.
6. _(если `requiresBackend`)_ создать роутер-эндпоинт `POST /api/v1/tools/<slug>`.
7. Написать тесты и прогнать `npm run check` (`just check`).

Иконку (`icon` в манифесте) бери из lucide-react. Если иконки ещё нет в
`packages/ui/src/lib/icons.ts` — допиши её туда (явный импорт, не доступ по строке).

## Пример: пошагово (инструмент `pdf-merge`)

### 1. Манифест

```ts
// packages/tools-registry/src/manifests/documents/pdf-merge.ts
import type { ToolManifest } from '../../types';

export const pdfMergeManifest: ToolManifest = {
  slug: 'pdf-merge',
  category: 'documents',
  names: { ru: 'Объединить PDF', en: 'Merge PDF' },
  descriptions: { ru: 'Соединяет несколько PDF в один', en: 'Combines multiple PDFs into one' },
  icon: 'Combine', // имя из lucide-react
  tags: ['pdf', 'merge', 'объединить', 'слить'],
  requiresBackend: true,
  addedAt: '2026-06-03',
};
```

### 2. Регистрация в агрегаторе

```ts
// packages/tools-registry/src/manifests/index.ts
import { pdfMergeManifest } from './documents/pdf-merge';

export const allManifests: ToolManifest[] = [
  pdfMergeManifest,
  // …остальные
];
```

После этого инструмент уже виден на главной, в сайдбаре, в поиске и в Cmd+K — без правок UI.

### 3. Route-компонент

```tsx
// apps/web/src/tools/pdf-merge.tsx
import { FileDropzone, JobProgress, ResultPanel, useJob } from '@browserytools/ui';
import { useState } from 'react';

import { env } from '@/lib/env';

export default function PdfMergeTool() {
  const job = useJob({ toolSlug: 'pdf-merge', apiBaseUrl: env.VITE_API_URL });
  const [files, setFiles] = useState<File[]>([]);

  if (job.state === 'success' && job.result) {
    return (
      <ResultPanel
        downloadUrl={job.result.downloadUrl}
        filename={job.result.filename}
        onReset={job.reset}
      />
    );
  }

  if (job.state === 'running' || job.state === 'uploading') {
    return <JobProgress jobId={job.jobId} apiBaseUrl={env.VITE_API_URL} />;
  }

  return (
    <FileDropzone
      accept={['.pdf']}
      maxFiles={10}
      onFilesSelected={(selected) => {
        setFiles(selected);
        void job.start(selected);
      }}
      {...(job.error ? { error: job.error.message } : {})}
    />
  );
}
```

Компонент рендерится **внутри** `ToolLayout` (breadcrumbs/заголовок/похожие подставляются
автоматически по манифесту) — см. `apps/web/src/routes/tools/$slug.tsx`. Возвращай только
внутренний UI инструмента.

### 4. Ленивый импорт

```ts
// apps/web/src/lib/tools.ts
const TOOL_COMPONENTS = {
  'pdf-merge': lazy(() => import('@/tools/pdf-merge')),
  // …остальные
};
```

Инструмент без записи здесь автоматически рендерится как «Coming soon».

### 5–6. Бэкенд (если `requiresBackend`)

Сервис по паттерну `DemoService` (`apps/api/src/api/services/_demo.py`): приём файла →
сохранение в MinIO → создание `JobStatus` → `task.delay(...)`. Эндпоинт по образцу
`apps/api/src/api/routers/tools/_demo.py`: `POST /api/v1/tools/<slug>` (multipart-поле `file`)
возвращает `{ job_id, status }`. Фронт через `useJob` опрашивает `GET /api/v1/jobs/{id}`
и забирает presigned URL на `success`. Тяжёлую работу — только в Celery-таске, не в HTTP-запросе.

Контракт фронт ↔ бэк (его ждёт `useJob`/`useJobStatus`):

```
POST /api/v1/tools/<slug>   (multipart: file[, options])  → { job_id, status }
GET  /api/v1/jobs/{job_id}                                → { status, result_url, error, … }
```

### 7. Тесты

- Реестр: добавь проверки в `packages/tools-registry/tests/registry.test.ts` (поиск/категория).
- UI инструмента: vitest + Testing Library в `apps/web` (или в инструменте).
- Бэкенд: unit + integration (testcontainers), маркер `@pytest.mark.integration`.

## Чек-лист

- [ ] Манифест создан и зарегистрирован в `allManifests`.
- [ ] Иконка есть в `packages/ui/src/lib/icons.ts`.
- [ ] Route-компонент создан и добавлен в `TOOL_COMPONENTS`.
- [ ] _(если бэкенд)_ сервис + эндпоинт `POST /api/v1/tools/<slug>` + Celery-таск.
- [ ] Тесты зелёные: `npm run check` / `just check`.
