# Как добавить PDF-инструмент

Опирается на инфраструктуру задачи 2.00: `PdfToolService` (общий пайплайн), `validate_pdf_file`,
`PdfLimits`, типизированные `PdfError`, Celery `run_pdf_tool`, фронтовый `PdfToolTemplate`.
Новый инструмент = манифест + схема опций + сервис-наследник + endpoint + страница.

Пример: вымышленный **«PDF Page Reorder»** (`pdf-reorder`) — меняет порядок страниц.

## 1. Манифест

```ts
// packages/tools-registry/src/manifests/documents/pdf-reorder.ts
import type { ToolManifest } from '../../types';

export const pdfReorderManifest: ToolManifest = {
  slug: 'pdf-reorder',
  category: 'documents',
  names: { ru: 'Переупорядочить страницы', en: 'Reorder pages' },
  descriptions: { ru: 'Меняет порядок страниц PDF', en: 'Reorders PDF pages' },
  icon: 'ListOrdered', // добавь иконку в packages/ui/src/lib/icons.ts, если её там нет
  tags: ['pdf', 'reorder', 'страницы', 'порядок'],
  requiresBackend: true,
  addedAt: '2026-06-03',
};
```

## 2. Регистрация манифеста

```ts
// packages/tools-registry/src/manifests/index.ts
import { pdfReorderManifest } from './documents/pdf-reorder';

export const allManifests: ToolManifest[] = [
  // …
  pdfReorderManifest,
];
```

## 3. Схема опций (бэк, Pydantic v2)

```python
# apps/api/src/api/schemas/documents.py (или отдельный файл инструмента)
from pydantic import BaseModel

class PdfReorderOptions(BaseModel):
    order: list[int]  # новый порядок страниц (0-based)
```

## 4. Сервис — наследник PdfToolService

```python
# apps/api/src/api/services/documents/pdf_reorder.py
import io
from typing import Any

from pypdf import PdfReader, PdfWriter

from .base import PdfToolService
from .pdf_utils import read_pdf


class PdfReorderService(PdfToolService[dict[str, Any], bytes]):
    tool_slug = "pdf-reorder"

    def _load_options(self, raw: dict[str, Any]) -> dict[str, Any]:
        return raw  # либо PdfReorderOptions(**raw).model_dump()

    async def _process(self, files: list[bytes], options: dict[str, Any]) -> bytes:
        reader: PdfReader = read_pdf(files[0])
        writer = PdfWriter()
        for index in options["order"]:
            writer.add_page(reader.pages[index])
        out = io.BytesIO()
        writer.write(out)
        return out.getvalue()
```

`PdfToolService` уже делает валидацию входов, загрузку из MinIO, сохранение результата и
обновление `job_status`. Тебе остаётся только `_process` (+ `_load_options`). Бизнес-логики
в базовом классе нет. Для доп. валидации переопредели `_validate_specific`.

## 5. Регистрация сервиса в фабрике

```python
# apps/api/src/api/services/documents/__init__.py (или там, где импортируются инструменты)
from .pdf_reorder import PdfReorderService
from .registry import register_pdf_service

register_pdf_service(PdfReorderService)
```

> Важно: модуль с `register_pdf_service(...)` должен импортироваться при старте API **и** в
> Celery-воркере (воркер резолвит сервис по slug). Проще всего — импортировать инструменты в
> `services/documents/__init__.py`, который тянется через `routers`/`tasks`.

## 6. Endpoint

Контракт фронта (`useJob`/`uploadFiles`): `POST /api/v1/tools/{slug}` с повторяющимся полем
`file` и JSON-строкой `options`. Используй общий хелпер `start_pdf_job`:

```python
# apps/api/src/api/routers/documents/pdf_reorder.py
from typing import Annotated
from fastapi import APIRouter, Depends, File, Form, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from ...db.models import User
from ...deps import get_current_user, get_db, get_storage
from ...schemas.documents import PdfJobStartResponse
from ...services.documents.pdf_reorder import PdfReorderService
from ...storage.base import FileStorage
from ._common import parse_options, start_pdf_job

router = APIRouter(prefix="/api/v1/tools", tags=["documents"])


@router.post("/pdf-reorder", response_model=PdfJobStartResponse)
async def reorder(
    file: Annotated[list[UploadFile], File()],
    db: Annotated[AsyncSession, Depends(get_db)],
    storage: Annotated[FileStorage, Depends(get_storage)],
    user: Annotated[User, Depends(get_current_user)],
    options: Annotated[str, Form()] = "{}",
) -> PdfJobStartResponse:
    service = PdfReorderService(storage, db)
    job_id = await start_pdf_job(
        service=service,
        files=file,
        options=parse_options(options),
        storage=storage,
        db=db,
        user=user,
    )
    return PdfJobStartResponse(job_id=job_id, status="pending")
```

Подключи роутер в `apps/api/src/api/main.py` (`app.include_router(pdf_reorder.router)`).

## 7. Страница фронта через PdfToolTemplate

```tsx
// apps/web/src/tools/pdf-reorder.tsx
import { getToolBySlug } from '@browserytools/tools-registry';
import { PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';

import { AppLink } from '@/components/AppLink';
import { env } from '@/lib/env';

interface Options extends Record<string, unknown> {
  order: number[];
}

function OptionsForm({ value, onChange, files }: OptionsFormProps<Options>) {
  // UI выбора порядка (только HeroUI-компоненты)
  return null;
}

export default function PdfReorderTool() {
  const manifest = getToolBySlug('pdf-reorder')!;
  return (
    <PdfToolTemplate<Options>
      manifest={manifest}
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ['.pdf'], maxFiles: 1 }}
      optionsForm={OptionsForm}
      defaultOptions={{ order: [] }}
      linkComponent={AppLink}
    />
  );
}
```

## 8. Ленивый импорт страницы

```ts
// apps/web/src/lib/tools.ts
const TOOL_COMPONENTS = {
  // …
  'pdf-reorder': lazy(() => import('@/tools/pdf-reorder')),
};
```

## 9. Тесты

- Реестр: поиск/категория находят `pdf-reorder` (`packages/tools-registry/tests`).
- Бэк (unit): `_process` на сгенерённом reportlab-PDF; валидация входов уже покрыта базой.
- Бэк (integration, маркер `integration`): `POST /api/v1/tools/pdf-reorder` → job → (с воркером)
  результат.
- Фронт: страница рендерит `PdfToolTemplate` (как `_pdf-tool-example`).

## Лимиты и приватность

Лимиты — `PdfLimits` (`services/documents/limits.py`); переопредели в сервисе при необходимости
(`limits = PdfLimits(max_files_per_job=1)`). Аналитика (`tool_started/completed/failed`) идёт
автоматически через `useJob`. Трекаем только размеры/коды, не имена/содержимое файлов.

## Лицензии

Только permissive-библиотеки: `pypdf` (BSD), `pikepdf` (MPL), `reportlab` (BSD),
`pdf2image`+poppler (BSD/MIT). **PyMuPDF/fitz запрещён (AGPL)** — не использовать.
