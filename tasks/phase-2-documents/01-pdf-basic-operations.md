# Задача 2.01: Базовые операции PDF (merge + split + rotate)

## Цель

Реализовать три простые операции, которые покрывают 60% повседневных нужд: объединение, разделение, поворот PDF. Все три на одной библиотеке (`pypdf`), общий паттерн — это идеальная задача после инфраструктуры, чтобы обкатать паттерн на нескольких инструментах сразу.

## Контекст

- Инфраструктура PDF готова (`PdfToolService` базовый класс, валидация, лимиты, `PdfToolTemplate` UI-шаблон)
- В реестре уже есть манифесты `pdf-merge`, `pdf-split` — добавь `pdf-rotate`, если не было

## ⚠️ Важно

- Только **HeroUI v3** для UI
- **SOLID, KISS, DRY** — каждый сервис наследует `PdfToolService`, не дублирует общий код
- Каждый инструмент трекается через `analytics.trackTool()` — start/complete/fail
- Ошибки автоматом идут в error_logs через middleware

## Что должно появиться

### Бэк

```
apps/api/src/api/
├── services/documents/
│   ├── pdf_merge.py
│   ├── pdf_split.py
│   └── pdf_rotate.py
├── schemas/documents.py             (расширить опциями для split, rotate)
├── routers/documents/
│   ├── pdf_merge.py
│   ├── pdf_split.py
│   └── pdf_rotate.py
└── tasks/documents/
    └── registry.py                  (регистрация tool_slug → service класс)
```

### Фронт

```
apps/web/src/tools/
├── pdf-merge.tsx
├── pdf-split.tsx
└── pdf-rotate.tsx

packages/ui/src/components/PdfPageGrid/   (новый компонент для split/rotate)
├── index.ts
├── PdfPageGrid.tsx
└── PdfPageThumbnail.tsx
```

### Тесты

```
apps/api/tests/integration/documents/
├── test_pdf_merge.py
├── test_pdf_split.py
└── test_pdf_rotate.py

apps/api/tests/fixtures/pdfs/
├── single-page.pdf
├── multi-page-5.pdf
├── multi-page-20.pdf
├── encrypted.pdf
├── corrupted.pdf
└── README.md (откуда взяты тестовые PDF, лицензия — публичные домена или собственные)
```

## Технические требования

### 1. PDF Merge

**Логика:** взять N PDF-файлов, склеить в один, страницы в указанном порядке.

**Сервис (`services/documents/pdf_merge.py`):**

```python
from pydantic import BaseModel, Field

class PdfMergeOptions(BaseModel):
    """Опции: ничего особенного, порядок задан порядком файлов на входе."""
    keep_bookmarks: bool = True

class PdfMergeResult(BaseModel):
    output_pages: int
    output_size_bytes: int

class PdfMergeService(PdfToolService[PdfMergeOptions, PdfMergeResult]):
    tool_slug = "pdf-merge"
    
    async def _process(
        self, 
        files: list[bytes], 
        options: PdfMergeOptions,
    ) -> tuple[bytes, PdfMergeResult]:
        writer = pypdf.PdfWriter()
        
        for data in files:
            reader = pypdf.PdfReader(io.BytesIO(data))
            for page in reader.pages:
                writer.add_page(page)
            
            if options.keep_bookmarks and reader.outline:
                # перенести закладки с правильным смещением
                ...
        
        output = io.BytesIO()
        writer.write(output)
        result_bytes = output.getvalue()
        
        return result_bytes, PdfMergeResult(
            output_pages=len(writer.pages),
            output_size_bytes=len(result_bytes),
        )
```

**UI (`apps/web/src/tools/pdf-merge.tsx`):**
- `PdfToolTemplate` с настройкой multiple files
- В options form: чекбокс "Сохранить закладки"
- В FileDropzone: drag-and-drop для **переупорядочивания** файлов до запуска (порядок важен!)
- Используй HeroUI `Card` + библиотеку `@dnd-kit/core` (headless, не UI — можно) для drag-and-drop. Если можно решить через HTML5 DnD без библиотеки — лучше так

### 2. PDF Split

**Логика:** разделить PDF на несколько по правилам — каждая страница в отдельный файл / по диапазонам страниц / по чётным-нечётным / каждые N страниц.

**Опции:**

```python
class SplitMode(str, Enum):
    EVERY_PAGE = "every_page"           # каждая страница → отдельный PDF
    BY_RANGES = "by_ranges"             # пользовательские диапазоны: "1-3,5,7-10"
    EVERY_N_PAGES = "every_n_pages"     # каждые N страниц → PDF
    ODD_EVEN = "odd_even"               # два файла: чётные и нечётные

class PdfSplitOptions(BaseModel):
    mode: SplitMode
    ranges: list[tuple[int, int]] | None = None  # для by_ranges
    chunk_size: int | None = None                # для every_n_pages
    
    @model_validator(mode="after")
    def validate_mode_params(self):
        if self.mode == SplitMode.BY_RANGES and not self.ranges:
            raise ValueError("ranges required for by_ranges mode")
        if self.mode == SplitMode.EVERY_N_PAGES and not self.chunk_size:
            raise ValueError("chunk_size required for every_n_pages mode")
        return self
```

**Сервис:** результат — ZIP-архив с несколькими PDF-файлами внутри. Используй `zipfile` из stdlib.

**UI (`apps/web/src/tools/pdf-split.tsx`):**
- После загрузки PDF — показать `PdfPageGrid` (thumbnail'ы всех страниц)
- HeroUI `Tabs` с режимами (Каждая страница / По диапазонам / По N страниц / Чёт-нечёт)
- Для "По диапазонам": HeroUI `Input` для текстового ввода вида `1-3,5,7-10` + парсер с валидацией
- В результате — ZIP скачивается одной кнопкой

### 3. PDF Rotate

**Логика:** повернуть все страницы или указанные на 90/180/270 градусов.

**Опции:**

```python
class RotateAngle(int, Enum):
    DEG_90 = 90
    DEG_180 = 180
    DEG_270 = 270

class PdfRotateOptions(BaseModel):
    angle: RotateAngle
    pages: list[int] | None = None  # None = все страницы; иначе — индексы (1-based)
```

**Сервис:** через `pypdf` — `page.rotate(angle)`.

**UI:**
- После загрузки — `PdfPageGrid` с thumbnail'ами
- HeroUI `RadioGroup` для угла (90 / 180 / 270)
- HeroUI `Switch` "Применить ко всем" vs "Выбрать страницы"
- Если "выбрать страницы" — клик по thumbnail добавляет/убирает из выбора (визуальный индикатор через HeroUI `Chip`)
- Превью — поворачивать thumbnail'ы CSS-трансформом для feedback'а

### PdfPageGrid (новый компонент)

Покажет thumbnail'ы всех страниц PDF в сетке. Используется в split и rotate.

```typescript
interface PdfPageGridProps {
  /** PDF файл для отрисовки */
  file: File;
  
  /** Выбираемый режим */
  selectable?: boolean;
  
  /** Выбранные индексы страниц (1-based) */
  selectedPages?: number[];
  onSelectionChange?: (pages: number[]) => void;
  
  /** Дополнительные индикаторы (например, угол поворота на странице) */
  pageBadges?: Record<number, React.ReactNode>;
  
  /** Размер thumbnail'ов */
  thumbnailSize?: "sm" | "md" | "lg";
}
```

- Использует HeroUI `Card` для каждой страницы
- Рендеринг через PDF.js (lazy)
- Виртуализация, если страниц > 100 (через `@tanstack/react-virtual`, headless — ОК)

### Endpoint паттерн

Все три endpoint'а следуют одному шаблону:

```python
# routers/documents/pdf_merge.py
@router.post("/start", response_model=JobStartResponse)
async def start_merge(
    files: list[UploadFile] = File(...),
    options: str = Form(...),  # JSON
    user: User = Depends(get_current_user),
    service: PdfMergeService = Depends(get_pdf_merge_service),
):
    parsed = PdfMergeOptions.model_validate_json(options)
    
    if len(files) < 2:
        raise InvalidInputError("Нужно минимум 2 файла")
    if len(files) > DEFAULT_LIMITS.max_files_per_job:
        raise TooManyFilesError(...)
    
    # Загрузить в MinIO, получить ключи
    keys = await upload_files_to_storage(files, ...)
    
    # Создать job и поставить в Celery
    job_id = await service.start(user.id, keys, parsed)
    
    return JobStartResponse(job_id=job_id, status="pending")
```

Везде одинаково. Если видишь что копи-паста — выноси в shared dependency / helper. **DRY!**

### Регистрация сервисов

В `tasks/documents/registry.py`:

```python
PDF_SERVICES: dict[str, type[PdfToolService]] = {
    "pdf-merge": PdfMergeService,
    "pdf-split": PdfSplitService,
    "pdf-rotate": PdfRotateService,
}

def resolve_pdf_service(slug: str) -> type[PdfToolService]:
    if slug not in PDF_SERVICES:
        raise UnknownToolError(f"Unknown PDF tool: {slug}")
    return PDF_SERVICES[slug]
```

Это используется в `run_pdf_tool` Celery task'е.

### Манифесты (обновить в реестре)

В `packages/tools-registry/src/manifests/documents/`:

- Сними флаг hidden (если был) с `pdf-merge.ts`, `pdf-split.ts`
- Добавь `pdf-rotate.ts`

Все три помечены `requiresBackend: true`.

### Тестовые PDF

В `tests/fixtures/pdfs/` положи:
- `single-page.pdf` — 1 страница, простой текст
- `multi-page-5.pdf` — 5 страниц
- `multi-page-20.pdf` — 20 страниц, для split
- `encrypted.pdf` — зашифрованный (для негативных тестов)
- `corrupted.pdf` — битый файл (для негативных тестов)

Создай через `reportlab` в скрипте `tests/fixtures/generate_pdfs.py` — чтобы можно было перегенерить и не коммитить большие бинарники (кроме encrypted и corrupted — их через скрипт сложнее).

## Тесты

### Integration (testcontainers PG/Redis/MinIO)

Для каждого инструмента:
- Happy path: загружаем валидный файл → ждём результат → проверяем содержимое
- Слишком большой файл → 413
- Слишком много страниц → ошибка
- Encrypted → ошибка
- Corrupted → ошибка
- Слишком много файлов (для merge) → ошибка
- Невалидные опции (например, range вне страниц) → ошибка
- Merge сохраняет содержимое: количество страниц = сумме входных
- Split возвращает ZIP с правильным количеством файлов

### Unit
- Парсер ranges для split: `"1-3,5,7-10"` → `[(1,3), (5,5), (7,10)]`
- Парсер валидирует: `"a-b"` → ошибка, `"5-3"` → ошибка
- Сервис rotate валидирует индексы страниц

### E2E (Playwright)
Минимум один — на самый частый инструмент (merge):
- Открыть `/tools/pdf-merge`
- Загрузить 2 фикстурных PDF
- Запустить
- Дождаться результата
- Скачать
- Проверить что файл скачался (без верификации содержимого — это integration test'а работа)

## Что НЕ входит в задачу

- ❌ Compress, конвертация в JPG, Word, Office — это следующие задачи
- ❌ Защита паролем (encrypt/decrypt) — отдельная задача
- ❌ Водяные знаки — отдельная задача
- ❌ OCR
- ❌ Редактирование текста PDF

## Definition of Done

- [ ] Открыть `/tools/pdf-merge`: загрузить 2-5 PDF, переставить порядок, объединить, скачать
- [ ] Открыть `/tools/pdf-split`: загрузить PDF, выбрать режим, скачать ZIP с разбитыми PDF
- [ ] Открыть `/tools/pdf-rotate`: загрузить PDF, выбрать страницы и угол, скачать повёрнутый
- [ ] Все три инструмента появились на главной странице
- [ ] При запуске и завершении инструмента events улетают в analytics
- [ ] Ошибки (большой файл, encrypted, corrupted) показываются человеческим текстом, не stack trace
- [ ] Integration-тесты на все три инструмента зелёные
- [ ] E2E smoke на merge зелёный
- [ ] `PdfPageGrid` работает плавно даже на PDF в 50 страниц
- [ ] Локализация: все UI-строки переведены RU/EN
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не делай отдельные общие dependencies на каждый инструмент — выноси в shared
- ❌ Не используй sync `open()` в Celery task — пути файлов в MinIO, скачивай через async
- ❌ Не отдавай результат сразу в API — всё через job_id (даже если merge быстрый)
- ❌ Не показывай stack trace на UI при ошибке — только локализованное сообщение по error code
- ❌ Не пиши свой PDF-парсер — pypdf справится
- ❌ Не делай thumbnails на бэке — клиент PDF.js справится

## Когда задача готова

1. Демо: каждый из 3 инструментов end-to-end на видео или скриншотах
2. Покажи структуру: видно DRY, видно SOLID (общий базовый класс)
3. Покажи тесты — все зелёные
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
