# Задача 2.03: Конвертация PDF ↔ JPG (обе стороны)

## Цель

Реализовать **два инструмента в одной задаче** (логически связаны, используют один стек):

1. **PDF → JPG** — растеризация каждой страницы PDF в изображение
2. **JPG → PDF** — упаковка одной или нескольких картинок в PDF

## ⚠️ Важно

- Только **HeroUI v3** для UI
- Наследуй `PdfToolService` для бэка
- Используй `PdfToolTemplate` для фронта (адаптировано под изображения для JPG → PDF)
- Аналитика, error logging — как обычно (см. CLAUDE.md)

## Что должно появиться

```
apps/api/src/api/
├── services/documents/
│   ├── pdf_to_jpg.py
│   └── jpg_to_pdf.py
├── schemas/documents.py             (+ опции)
├── routers/documents/
│   ├── pdf_to_jpg.py
│   └── jpg_to_pdf.py
└── tasks/documents/registry.py      (зарегистрировать оба)

apps/web/src/tools/
├── pdf-to-jpg.tsx
└── jpg-to-pdf.tsx

packages/tools-registry/src/manifests/documents/
├── pdf-to-jpg.ts
└── jpg-to-pdf.ts

apps/api/tests/integration/documents/
├── test_pdf_to_jpg.py
└── test_jpg_to_pdf.py
```

## Технические требования

### Stack
- **PDF → JPG:** `pdf2image` + `poppler-utils` (уже в Dockerfile)
- **JPG → PDF:** `Pillow` (PIL) + `reportlab`

### 1. PDF → JPG

**Опции:**

```python
class PdfToJpgMode(str, Enum):
    EACH_PAGE = "each_page"        # каждая страница → JPG (результат — ZIP)
    SINGLE_LONG = "single_long"    # все страницы склеены в одно длинное изображение

class PdfToJpgOptions(BaseModel):
    mode: PdfToJpgMode = PdfToJpgMode.EACH_PAGE
    dpi: int = Field(150, ge=72, le=600)
    quality: int = Field(85, ge=10, le=100)
    page_range: list[int] | None = None  # None = все страницы (1-based)
```

**Сервис:**

```python
class PdfToJpgService(PdfToolService[PdfToJpgOptions, PdfToJpgResult]):
    tool_slug = "pdf-to-jpg"
    
    async def _process(
        self, 
        files: list[bytes], 
        options: PdfToJpgOptions,
    ) -> tuple[bytes, PdfToJpgResult]:
        if len(files) != 1:
            raise InvalidInputError("Один файл за раз")
        
        from pdf2image import convert_from_bytes
        from PIL import Image
        
        # convert_from_bytes — синхронная, оборачиваем в run_in_executor для не блокировки event loop
        loop = asyncio.get_running_loop()
        images = await loop.run_in_executor(
            None,
            lambda: convert_from_bytes(
                files[0],
                dpi=options.dpi,
                fmt="jpeg",
                jpegopt={"quality": options.quality, "optimize": True},
                first_page=min(options.page_range) if options.page_range else None,
                last_page=max(options.page_range) if options.page_range else None,
            )
        )
        
        if options.page_range:
            # Отфильтровать только запрошенные страницы (если range не сплошной)
            ...
        
        if options.mode == PdfToJpgMode.EACH_PAGE:
            # Упаковать в ZIP
            output = self._pack_as_zip(images, options.quality)
        else:
            # Склеить вертикально в одно изображение
            output = self._stack_vertically(images, options.quality)
        
        return output, PdfToJpgResult(pages_count=len(images))
```

**UI:**
- `PdfToolTemplate` — стандарт
- В options form:
  - HeroUI `RadioGroup`: каждая страница / одно изображение
  - HeroUI `Slider` для DPI (72-600)
  - HeroUI `Slider` для quality (10-100)
  - (опц.) выбор диапазона страниц через `Input` с парсингом
- Результат:
  - Если EACH_PAGE — ZIP скачивается, превью первых N изображений в HeroUI `Card` grid
  - Если SINGLE_LONG — одно изображение, превью + скачать

### 2. JPG → PDF

**Опции:**

```python
class PageSize(str, Enum):
    A4 = "A4"
    LETTER = "Letter"
    A3 = "A3"
    FIT = "fit"  # размер страницы = размер изображения

class PageOrientation(str, Enum):
    AUTO = "auto"
    PORTRAIT = "portrait"
    LANDSCAPE = "landscape"

class JpgToPdfOptions(BaseModel):
    page_size: PageSize = PageSize.A4
    orientation: PageOrientation = PageOrientation.AUTO
    margin_mm: int = Field(10, ge=0, le=50)
    one_image_per_page: bool = True
    fit_to_page: bool = True  # масштабировать под размер страницы
```

**Сервис:**

```python
class JpgToPdfService(PdfToolService[JpgToPdfOptions, JpgToPdfResult]):
    tool_slug = "jpg-to-pdf"
    
    async def _process(
        self, 
        files: list[bytes], 
        options: JpgToPdfOptions,
    ) -> tuple[bytes, JpgToPdfResult]:
        # Валидируем что все файлы — изображения
        from PIL import Image
        
        images = []
        for data in files:
            try:
                img = Image.open(io.BytesIO(data))
                img.load()  # форсит чтение
                if img.mode == "RGBA":
                    # PDF не поддерживает прозрачность — конвертируем
                    img = img.convert("RGB")
                images.append(img)
            except Exception as e:
                raise InvalidInputError(f"Not a valid image: {e}")
        
        # Используем PIL для простого случая — он умеет сохранять multi-page PDF
        output = io.BytesIO()
        
        if options.page_size == PageSize.FIT and options.one_image_per_page:
            # Простой случай — PIL прямо умеет
            images[0].save(
                output,
                format="PDF",
                save_all=True,
                append_images=images[1:],
                resolution=100.0,
            )
        else:
            # Сложный случай — через reportlab с настройкой страниц
            output = await self._create_pdf_with_layout(images, options)
        
        return output.getvalue(), JpgToPdfResult(pages_count=len(images))
```

**Поддерживаемые форматы изображений:**
- JPEG (.jpg, .jpeg)
- PNG (.png)
- WEBP (.webp)
- HEIC (.heic, .heif) — через `pillow-heif`
- BMP, TIFF — менее приоритетны, но добавь

**Dockerfile:** убедись что `pillow-heif` установлен (через uv в pyproject.toml).

**UI:**
- FileDropzone с `accept: [".jpg", ".jpeg", ".png", ".webp", ".heic", ".bmp", ".tiff"]`, `maxFiles: 50`
- После загрузки — grid превью с drag-drop переупорядочивания (как в pdf-merge)
- В options form:
  - HeroUI `Select` для размера страницы
  - HeroUI `RadioGroup` для ориентации
  - HeroUI `Slider` или `Input` для margin
  - HeroUI `Switch` "По одному на страницу" vs "Несколько на страницу"
  - HeroUI `Switch` "Подгонять под размер"
- Превью результата (первая страница) через PDF.js

## Тесты

### Integration

**pdf-to-jpg:**
- 5-страничный PDF → 5 JPG в ZIP
- DPI 72 vs 300 — заметная разница в размере
- Range `[1, 3, 5]` → 3 файла в ZIP
- SINGLE_LONG режим: одно изображение, высота = сумма высот всех страниц
- Encrypted PDF → понятная ошибка

**jpg-to-pdf:**
- Загрузка 1 JPG → PDF с 1 страницей
- Загрузка 5 разных форматов → PDF с 5 страницами
- HEIC файл конвертируется
- A4 размер страницы соблюдается (проверка через pypdf)
- Margin 0 vs 20 mm — содержимое разной площади
- RGBA PNG (с прозрачностью) → корректно конвертируется в RGB
- Слишком большой файл → ошибка

### Unit
- Парсинг page_range
- Расчёт layout страницы (если несколько изображений на страницу)

## Definition of Done

- [ ] Открыть `/tools/pdf-to-jpg`: загрузить PDF, выбрать режим/DPI/качество, скачать
- [ ] Открыть `/tools/jpg-to-pdf`: загрузить 1-N изображений, настроить страницы, скачать PDF
- [ ] Drag-drop переупорядочивания работает в jpg-to-pdf
- [ ] HEIC (с iPhone) файлы принимаются и конвертируются
- [ ] Превью результата (первая страница) показывается перед скачиванием
- [ ] Аналитика трекает оба инструмента с metadata `{mode, dpi, quality, pages_count}`
- [ ] Integration-тесты зелёные на оба инструмента
- [ ] Манифесты в реестре, оба на главной
- [ ] Локализация RU/EN
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не используй `convert_from_bytes()` синхронно — оборачивай в executor
- ❌ Не загружай все страницы PDF в память одновременно — стримируй где возможно (для очень больших файлов)
- ❌ Не делай конвертацию RGBA → RGB через простое отбрасывание альфа-канала — наложи на белый фон
- ❌ Не используй `imghdr` для определения формата (устарел) — используй PIL.Image.open
- ❌ Не клади несжатые изображения в PDF — quality < 100

## Когда задача готова

1. Демо pdf-to-jpg: PDF в 10 страниц → ZIP с 10 JPG
2. Демо jpg-to-pdf: 5 фоток с телефона (включая HEIC) → один PDF
3. Покажи Integration-тесты — зелёные
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
