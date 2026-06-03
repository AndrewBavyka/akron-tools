# Задача 2.00: PDF-инфраструктура (общий пайплайн)

## Цель

Заложить общую инфраструктуру для **всех** PDF-инструментов: общий сервис-базу, валидацию, лимиты, шаблон UI-страницы. После этой задачи добавление каждого следующего PDF-инструмента — 1 манифест + 1 сервис-наследник + 1 endpoint + 1 страница.

## Контекст

- Phase 1 полностью закрыта (см. CLAUDE.md "Что готово")
- Бэк FastAPI, очередь Celery, MinIO, аналитика — работают
- UI-каркас с FileDropzone, JobProgress, useJob — есть
- Реестр инструментов — есть

В этой задаче **ещё нет ни одного работающего инструмента** — только инфраструктура. Первый рабочий инструмент (PDF merge) появится в следующей задаче.

## ⚠️ Важно

- Используй **только HeroUI v3** для UI. Если компонента не хватает — **остановись и спроси**
- Соблюдай **SOLID, KISS, DRY** (см. CLAUDE.md)
- Все user-actions трекай через `analytics.track()` (см. модуль analytics-client)
- Ошибки на бэке автоматически попадают в error_logs через middleware — не дублируй вручную

## Что должно появиться

### Бэкенд

```
apps/api/src/api/
├── services/
│   └── documents/
│       ├── __init__.py
│       ├── base.py                  (PdfToolService базовый класс)
│       ├── pdf_validation.py        (валидация PDF: размер, страницы, encrypted)
│       ├── pdf_utils.py             (общие хелперы pypdf)
│       ├── exceptions.py            (PdfError, PdfTooLargeError, etc.)
│       └── limits.py                (лимиты: max_size, max_pages, max_files)
├── routers/
│   └── documents/
│       ├── __init__.py
│       └── _common.py               (общие dependencies для documents/*)
├── tasks/
│   └── documents/
│       ├── __init__.py
│       └── base.py                  (общая Celery task-обёртка для PDF)
└── schemas/
    └── documents.py                 (общие схемы: PdfJobStart, PdfJobResult)

infra/docker/api.Dockerfile
└── обновить: добавить poppler-utils, libreoffice, ghostscript
   (понадобятся для разных PDF-задач — поставим заранее)
```

### Фронтенд

```
packages/ui/src/components/
└── PdfToolTemplate/
    ├── index.ts
    ├── PdfToolTemplate.tsx          (готовый шаблон страницы инструмента)
    └── PdfFilePreview.tsx           (превью PDF — thumbnail первой страницы)

apps/web/src/tools/
└── _pdf-tool-example.tsx            (демо-инструмент через PdfToolTemplate, не в реестре)
```

### Документация

```
docs/architecture/
└── adding-a-pdf-tool.md             (пошаговая инструкция)
```

## Технические требования

### Stack для PDF (закрепить точные версии)

**Основные библиотеки** (Permissive-лицензии, см. CLAUDE.md):
- `pypdf` 5.x — основа для большинства операций (BSD)
- `pikepdf` 9.x — низкоуровневые операции, защита, сжатие (MPL 2.0)
- `pdf2docx` 0.5.x — конвертация в Word (MIT — поменяли лицензию в 2024)
- `reportlab` — создание новых PDF (BSD)
- `pdf2image` + `poppler-utils` — растеризация (BSD/MIT)
- `ocrmypdf` — OCR (MPL 2.0, опционально)

**ЗАПРЕЩЕНО**:
- ❌ `PyMuPDF` / `fitz` — AGPL-лицензия. Не использовать без юридического согласования

### Лимиты (services/documents/limits.py)

```python
from dataclasses import dataclass

@dataclass(frozen=True)
class PdfLimits:
    max_file_size_mb: int = 100
    max_pages_per_file: int = 1000
    max_files_per_job: int = 20
    max_total_size_mb: int = 500  # для merge
    job_timeout_seconds: int = 300

DEFAULT_LIMITS = PdfLimits()
```

Лимиты централизованы — каждый инструмент может переопределить под себя.

### Базовый сервис (services/documents/base.py)

```python
from abc import ABC, abstractmethod
from typing import Generic, TypeVar
from uuid import UUID

from api.storage.base import FileStorage
from api.db.session import AsyncSession

InputT = TypeVar("InputT")  # параметры конкретного инструмента
OutputT = TypeVar("OutputT")

class PdfToolService(ABC, Generic[InputT, OutputT]):
    """
    Базовый класс для всех PDF-инструментов.
    
    Реализует общий пайплайн:
    1. Валидация входных файлов
    2. Загрузка из MinIO
    3. Вызов абстрактного _process()
    4. Сохранение результата в MinIO
    5. Обновление job_status
    
    Наследники реализуют только _process() — бизнес-логику.
    """
    
    tool_slug: str  # переопределить в наследнике
    limits: PdfLimits = DEFAULT_LIMITS
    
    def __init__(self, storage: FileStorage, db: AsyncSession):
        self.storage = storage
        self.db = db
    
    async def start(
        self, 
        user_id: UUID, 
        input_keys: list[str], 
        options: InputT,
    ) -> UUID:
        """Создаёт job, ставит в очередь Celery, возвращает job_id."""
        ...
    
    async def execute(self, job_id: UUID) -> None:
        """Выполняется в Celery worker'е."""
        try:
            job = await self._load_job(job_id)
            self._validate(job.input_keys, job.options)
            
            input_files = await self._download_inputs(job.input_keys)
            result = await self._process(input_files, job.options)
            result_key = await self._upload_result(result, job_id)
            
            await self._mark_success(job, result_key)
        except Exception as e:
            await self._mark_failed(job, e)
            raise
    
    @abstractmethod
    async def _process(
        self, 
        files: list[bytes], 
        options: InputT,
    ) -> OutputT:
        """Конкретная логика инструмента. Реализуется в наследнике."""
        ...
    
    def _validate(self, input_keys: list[str], options: InputT) -> None:
        # Общая валидация: количество файлов, типы
        # Дополнительная валидация — в _validate_specific (override опц.)
        ...
```

### Валидация PDF (services/documents/pdf_validation.py)

```python
async def validate_pdf_file(
    data: bytes, 
    limits: PdfLimits,
) -> PdfMetadata:
    """
    Проверяет:
    - Размер
    - Что это валидный PDF (magic bytes)
    - Количество страниц
    - Не зашифрован ли (опц.)
    
    Возвращает метаданные.
    Бросает типизированные исключения.
    """
    if len(data) > limits.max_file_size_mb * 1024 * 1024:
        raise PdfTooLargeError(...)
    
    if not data.startswith(b"%PDF-"):
        raise InvalidPdfError(...)
    
    reader = pypdf.PdfReader(io.BytesIO(data))
    
    if reader.is_encrypted:
        # Для большинства инструментов это блокер
        # Для "unlock" инструмента это норм — он переопределит
        raise EncryptedPdfError(...)
    
    if len(reader.pages) > limits.max_pages_per_file:
        raise TooManyPagesError(...)
    
    return PdfMetadata(
        pages=len(reader.pages),
        encrypted=reader.is_encrypted,
        size_bytes=len(data),
        ...
    )
```

### Типизированные исключения (services/documents/exceptions.py)

```python
from api.exceptions import DomainError

class PdfError(DomainError):
    """Базовая ошибка PDF-операций."""
    code = "PDF_ERROR"

class InvalidPdfError(PdfError):
    code = "INVALID_PDF"
    status_code = 400

class PdfTooLargeError(PdfError):
    code = "PDF_TOO_LARGE"
    status_code = 413

class TooManyPagesError(PdfError):
    code = "TOO_MANY_PAGES"
    status_code = 400

class TooManyFilesError(PdfError):
    code = "TOO_MANY_FILES"
    status_code = 400

class EncryptedPdfError(PdfError):
    code = "PDF_ENCRYPTED"
    status_code = 400

class PdfProcessingError(PdfError):
    code = "PDF_PROCESSING_FAILED"
    status_code = 500

class CorruptedPdfError(PdfError):
    code = "PDF_CORRUPTED"
    status_code = 400
```

### Паттерн endpoint'ов

Каждый PDF-инструмент будет иметь два endpoint'а:

```python
# POST /api/v1/tools/documents/{slug}/start
async def start_tool(
    slug: str,
    files: list[UploadFile],
    options_json: str = Form(...),  # JSON-строка с параметрами
    user: User = Depends(get_current_user),
    service_factory = Depends(get_pdf_service_factory),
):
    """
    1. Валидирует MIME и размеры
    2. Грузит файлы в MinIO
    3. Создаёт job
    4. Возвращает {job_id, status: 'pending'}
    """

# GET /api/v1/jobs/{job_id} — общий, уже существует
```

### Celery task обёртка (tasks/documents/base.py)

```python
from celery import shared_task

@shared_task(
    bind=True,
    autoretry_for=(),  # не ретраить — пользователь сам перезапустит
    time_limit=300,
    soft_time_limit=280,
)
def run_pdf_tool(self, tool_slug: str, job_id: str):
    """
    Универсальная Celery-задача для всех PDF-инструментов.
    Резолвит сервис по slug и вызывает execute().
    """
    service = resolve_pdf_service(tool_slug)
    # Через event loop т.к. сервис async
    asyncio.run(service.execute(UUID(job_id)))
```

### Frontend: PdfToolTemplate

Шаблон страницы PDF-инструмента — компонент-обёртка над `ToolLayout`:

```typescript
interface PdfToolTemplateProps<Options> {
  manifest: ToolManifest;
  
  /** Конфигурация загрузки */
  upload: {
    accept: string[];
    maxSize?: number;
    maxFiles?: number;
    minFiles?: number;
  };
  
  /** Компонент с настройками инструмента */
  optionsForm: React.ComponentType<OptionsFormProps<Options>>;
  
  /** Дефолтные опции */
  defaultOptions: Options;
  
  /** Валидатор опций перед отправкой */
  validateOptions?: (opts: Options) => string | null;
}

export function PdfToolTemplate<Options>(props: PdfToolTemplateProps<Options>) {
  // 1. FileDropzone (из ui-kit)
  // 2. (если файлы загружены) optionsForm
  // 3. (если start вызван) JobProgress
  // 4. (если success) ResultPanel с превью + кнопка скачать
  // 5. Везде использует useJob hook
  // 6. Трекает в analytics через useToolAnalytics
}
```

Используй только HeroUI компоненты: `Card`, `Button`, `Divider`, `Spinner`, `Progress`.

### Превью PDF (PdfFilePreview)

Для отрисовки thumbnail'а первой страницы PDF на клиенте:
- Можно через **PDF.js** (`pdfjs-dist`, MIT) — рендерим страницу в canvas
- Только для первой страницы, мелкий размер (≤200px)
- Lazy-load: грузим pdfjs только когда нужно

PDF.js — это **headless** библиотека для парсинга PDF, не UI. Использовать ОК.

### Обновление Dockerfile для API

В `infra/docker/api.Dockerfile` добавь системные пакеты:

```dockerfile
FROM python:3.12-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    poppler-utils \
    libreoffice \
    libreoffice-writer \
    libreoffice-calc \
    libreoffice-impress \
    ghostscript \
    fonts-liberation \
    fonts-dejavu \
    && rm -rf /var/lib/apt/lists/*

# Установить uv и зависимости
COPY pyproject.toml uv.lock ./
RUN pip install uv && uv sync --frozen

COPY src/ ./src/
# ...
```

Размер образа: вырастет до ~1.5GB из-за LibreOffice. Это норма, мы это переживём.

### Документация: adding-a-pdf-tool.md

Реальный пошаговый гайд: "Как добавить PDF-инструмент за 30 минут". Опиши на примере вымышленного инструмента "PDF Page Reorder":

1. Создаём манифест: `packages/tools-registry/src/manifests/documents/pdf-reorder.ts`
2. Регистрируем в `manifests/index.ts`
3. Создаём схему опций: `apps/api/.../schemas/documents.py`
4. Создаём сервис: `apps/api/.../services/documents/pdf_reorder.py` (наследует `PdfToolService`)
5. Регистрируем сервис в фабрике
6. Создаём endpoint в `routers/documents/pdf_reorder.py`
7. Создаём страницу фронта: `apps/web/src/tools/pdf-reorder.tsx`
8. Добавляем lazy-импорт в роутер
9. Пишем тесты

Каждый шаг — с реальным кодом примером.

## Definition of Done

- [ ] Базовый класс `PdfToolService` готов с общим pipeline'ом
- [ ] Валидация PDF выделена в отдельный модуль и покрыта тестами
- [ ] Типизированные исключения определены и обрабатываются глобальным handler'ом
- [ ] Лимиты вынесены в `limits.py` и используются везде
- [ ] Celery-обёртка `run_pdf_tool` работает (можно проверить на _demo)
- [ ] `PdfToolTemplate` отрендерен (через демо-страницу), показывает FileDropzone → options → JobProgress → результат
- [ ] `PdfFilePreview` рендерит thumbnail первой страницы любого PDF
- [ ] Dockerfile API содержит poppler, libreoffice, ghostscript — `docker build` проходит
- [ ] `docs/architecture/adding-a-pdf-tool.md` написан с реальным примером
- [ ] Unit-тесты: валидация, лимиты, базовый класс с моками
- [ ] Все CHECKs зелёные (`just check`)
- [ ] **Никаких рабочих инструментов в реестре** — только заглушки. Реальные пойдут в следующей задаче
- [ ] CLAUDE.md обновлён в "Что готово"
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не подключай PyMuPDF — даже если он удобнее (AGPL!)
- ❌ Не вкладывай бизнес-логику в `PdfToolService` — там только общий pipeline
- ❌ Не используй sync IO внутри Celery task если можно async через asyncio.run
- ❌ Не игнорируй encrypted PDF — бросай типизированную ошибку
- ❌ Не выставляй лимиты "с запасом" — поставь разумные, увеличим если будут жалобы

## Когда задача готова

1. Покажи `_pdf-tool-example.tsx` в действии (через временный route)
2. Покажи Docker build API с новыми пакетами
3. Покажи структуру `services/documents/`
4. Покажи `docs/architecture/adding-a-pdf-tool.md`
5. Обнови CLAUDE.md и PROGRESS.md
6. **Стоп** — жди review
