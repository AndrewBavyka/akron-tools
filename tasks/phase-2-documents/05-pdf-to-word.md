# Задача 2.05: PDF → Word

## Цель

Реализовать конвертацию PDF в редактируемый Word-документ (.docx). Это вторая по запрашиваемости функция после Office → PDF. Используем `pdf2docx` (MIT-лицензия).

## ⚠️ Важно

- Только **HeroUI v3** для UI
- Наследуй `PdfToolService`
- `pdf2docx` **MIT** — лицензия безопасная, использовать разрешено
- Аналитика и error logging — стандарт

## Что должно появиться

```
apps/api/src/api/
├── services/documents/
│   └── pdf_to_word.py
├── schemas/documents.py             (+ PdfToWordOptions)
├── routers/documents/
│   └── pdf_to_word.py
└── tasks/documents/registry.py      (зарегистрировать pdf-to-word)

apps/web/src/tools/
└── pdf-to-word.tsx

packages/tools-registry/src/manifests/documents/
└── pdf-to-word.ts

apps/api/tests/integration/documents/
└── test_pdf_to_word.py
```

## Технические требования

### Stack
- `pdf2docx` — основная библиотека
- Под капотом использует PyMuPDF — **но**: `pdf2docx` поставляется как **MIT** пакет, и юридическая позиция в том, что использовать его как библиотеку MIT можно. Если юристы вашей компании скажут что AGPL-зависимость "заразна" — это блокер. **На момент задачи: оставляем pdf2docx, но в README отметь риск**

### Альтернатива (на случай если pdf2docx запретят)

Если AGPL-зависимость pdf2docx через PyMuPDF неприемлема, рабочий план B:
1. **LibreOffice** в обратную сторону: PDF → DOCX через `soffice --convert-to docx`
   - Качество хуже чем pdf2docx, но лицензионно чисто (MPL/LGPL)
   - Уже умеем работать с LibreOffice (см. предыдущая задача)
2. **Кастомное решение** на `pypdf` + `python-docx`: парсим текст, переносим в Word
   - Сложно, теряет форматирование
   - Только text-only PDF

**Стратегия:** реализуй основной путь через `pdf2docx`, но абстрагируй за интерфейс `PdfToWordConverter`, чтобы можно было заменить реализацию без переписывания сервиса. Это SOLID-DIP.

### Опции

```python
class PdfToWordOptions(BaseModel):
    # pdf2docx работает практически без опций
    preserve_layout: bool = True       # сохранять разметку (если False — только текст)
    pages: list[int] | None = None     # None = все страницы (1-based)
```

### Реализация через интерфейс

```python
# services/documents/pdf_to_word.py
from typing import Protocol

class PdfToWordConverter(Protocol):
    async def convert(
        self, 
        pdf_data: bytes, 
        options: PdfToWordOptions,
    ) -> bytes:
        ...

class Pdf2DocxConverter:
    """Конвертер на базе pdf2docx (MIT-licensed library)."""
    
    async def convert(self, pdf_data: bytes, options: PdfToWordOptions) -> bytes:
        from pdf2docx import Converter
        import tempfile
        
        with tempfile.TemporaryDirectory() as tmpdir:
            tmpdir = Path(tmpdir)
            pdf_path = tmpdir / "input.pdf"
            docx_path = tmpdir / "output.docx"
            
            pdf_path.write_bytes(pdf_data)
            
            # pdf2docx синхронный, оборачиваем в executor
            loop = asyncio.get_running_loop()
            await loop.run_in_executor(
                None,
                lambda: self._do_convert(pdf_path, docx_path, options)
            )
            
            return docx_path.read_bytes()
    
    def _do_convert(self, pdf_path: Path, docx_path: Path, options: PdfToWordOptions) -> None:
        from pdf2docx import Converter
        
        cv = Converter(str(pdf_path))
        try:
            kwargs = {}
            if options.pages:
                # pdf2docx использует 0-based индексы
                kwargs["pages"] = [p - 1 for p in options.pages]
            cv.convert(str(docx_path), **kwargs)
        finally:
            cv.close()


class LibreOfficeConverter:
    """Альтернатива через LibreOffice. План Б."""
    
    def __init__(self, libreoffice: LibreOfficeConverter):
        self.lo = libreoffice
    
    async def convert(self, pdf_data: bytes, options: PdfToWordOptions) -> bytes:
        return await self.lo.convert_to_format(pdf_data, ".pdf", "docx")


class PdfToWordService(PdfToolService[PdfToWordOptions, PdfToWordResult]):
    tool_slug = "pdf-to-word"
    
    def __init__(self, storage, db, converter: PdfToWordConverter):
        super().__init__(storage, db)
        self.converter = converter
    
    async def _process(
        self,
        files: list[bytes],
        options: PdfToWordOptions,
    ) -> tuple[bytes, PdfToWordResult]:
        if len(files) != 1:
            raise InvalidInputError("Один файл за раз")
        
        docx_data = await self.converter.convert(files[0], options)
        
        return docx_data, PdfToWordResult(
            output_size=len(docx_data),
        )
```

В `deps.py`:

```python
def get_pdf_to_word_converter() -> PdfToWordConverter:
    """Здесь можно переключиться между реализациями."""
    return Pdf2DocxConverter()  # или LibreOfficeConverter
```

### UI

```typescript
// apps/web/src/tools/pdf-to-word.tsx
export default function PdfToWordPage() {
  const manifest = getToolBySlug("pdf-to-word")!;
  
  return (
    <PdfToolTemplate
      manifest={manifest}
      upload={{ accept: [".pdf"], maxFiles: 1 }}
      defaultOptions={{ preserve_layout: true }}
      optionsForm={({ value, onChange }) => (
        <Card>
          <CardBody className="space-y-4">
            <Switch
              isSelected={value.preserve_layout}
              onValueChange={(v) => onChange({ ...value, preserve_layout: v })}
            >
              {t("pdf_to_word.preserve_layout")}
            </Switch>
            
            <p className="text-sm text-default-500">
              {t("pdf_to_word.warning")}
              {/* "Качество конвертации зависит от исходного PDF. 
                   Сканы и сложная вёрстка могут потерять форматирование." */}
            </p>
          </CardBody>
        </Card>
      )}
    />
  );
}
```

### Манифест

```typescript
export const pdfToWordManifest: ToolManifest = {
  slug: "pdf-to-word",
  category: "documents",
  names: {
    ru: "PDF → Word",
    en: "PDF to Word",
  },
  descriptions: {
    ru: "Конвертация в редактируемый .docx",
    en: "Convert to editable .docx",
  },
  icon: "FileText",
  tags: ["pdf", "word", "docx", "convert", "конвертация", "редактируемый"],
  requiresBackend: true,
  addedAt: "2026-01-01",
};
```

### Известные ограничения (опиши в UI)

В options form или в виде HeroUI `Alert` помести предупреждение:
- Сканы (image-based PDF) → плохая конвертация, текст не будет редактируемым
- Сложная вёрстка с колонками может разъехаться
- Шрифты заменяются на ближайшие доступные
- Векторная графика конвертируется в изображения

### Лицензионная заметка в README

В `apps/api/src/api/services/documents/pdf_to_word.py` в docstring добавь комментарий:

```python
"""
PDF → Word converter.

Использует pdf2docx (MIT licensed).
ВАЖНО: pdf2docx имеет транзитивную зависимость от PyMuPDF (AGPL).
Это создаёт юридический риск для коммерческого использования.

Если юристы запретят AGPL-транзитивные зависимости — переключись на
LibreOfficeConverter в `deps.py:get_pdf_to_word_converter()`.

См. CLAUDE.md, раздел "Запрещено без согласования".
"""
```

## Тесты

### Integration
- Простой текстовый PDF → DOCX, текст сохраняется (валидируем через `python-docx`)
- PDF с таблицей → DOCX с таблицей (грубая проверка: в DOCX есть w:tbl)
- PDF с изображением → DOCX с изображением
- Скан-PDF (image-only) → DOCX с изображениями (без текста — это OK)
- Encrypted PDF → понятная ошибка
- Pages filter `[1, 3]` → DOCX с 2 страницами текста

### Unit
- Mock converter, проверяем сервис
- Проверяем что pages 1-based в API превращается в 0-based для pdf2docx

## Definition of Done

- [ ] `/tools/pdf-to-word`: загрузка PDF → скачивание .docx
- [ ] Текстовый PDF конвертируется с сохранением структуры
- [ ] PDF с таблицами конвертируется (хотя бы базово)
- [ ] Предупреждения для пользователя видны в UI (сканы, сложная вёрстка)
- [ ] Конвертер абстрагирован за интерфейс — план Б через LibreOffice описан и реализован (даже если не активен)
- [ ] Лицензионный риск задокументирован в коде и в README
- [ ] Integration-тесты зелёные
- [ ] Манифест в реестре, инструмент на главной
- [ ] Аналитика: `{output_size, pages_processed, success}`
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не вшивай `pdf2docx` напрямую в сервис — за интерфейсом!
- ❌ Не игнорируй риск AGPL — задокументируй и спроси юристов
- ❌ Не обещай пользователю "идеальную конвертацию" — реализм в UI
- ❌ Не оставляй tempfile без cleanup — используй TemporaryDirectory
- ❌ Не запускай pdf2docx синхронно в эвент-лупе — через `run_in_executor`

## Когда задача готова

1. Демо: текстовый PDF → DOCX, открыть в Word/LibreOffice, текст редактируется
2. Покажи код с интерфейсом и двумя реализациями (даже если одна неактивна)
3. Покажи лицензионную заметку
4. Покажи тесты
5. Обнови CLAUDE.md и PROGRESS.md
6. **Стоп** — жди review (важно обсудить юр-риск!)
