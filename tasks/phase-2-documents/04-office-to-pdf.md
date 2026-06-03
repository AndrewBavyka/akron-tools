# Задача 2.04: Конвертация Office → PDF (Word/Excel/PowerPoint)

## Цель

Реализовать инструмент "Office → PDF": загружаешь .docx/.doc/.xlsx/.xls/.pptx/.ppt → получаешь PDF. Это самая запрашиваемая функция iLovePDF в офисах.

Используем **LibreOffice в headless-режиме** через subprocess.

## ⚠️ Важно

- Только **HeroUI v3** для UI
- Наследуй `PdfToolService`
- Используй `PdfToolTemplate`
- Аналитика, error logging — стандарт (см. CLAUDE.md)

## Что должно появиться

```
apps/api/src/api/
├── services/documents/
│   ├── office_to_pdf.py
│   └── libreoffice.py               (общая обёртка вокруг soffice subprocess)
├── schemas/documents.py             (+ OfficeToPdfOptions)
├── routers/documents/
│   └── office_to_pdf.py
└── tasks/documents/registry.py      (зарегистрировать office-to-pdf)

apps/web/src/tools/
└── office-to-pdf.tsx

packages/tools-registry/src/manifests/documents/
└── office-to-pdf.ts

apps/api/tests/integration/documents/
└── test_office_to_pdf.py

apps/api/tests/fixtures/office/
├── sample.docx
├── sample.doc
├── sample.xlsx
├── sample.pptx
└── README.md
```

## Технические требования

### Stack
- **LibreOffice headless** — уже установлен в Dockerfile (задача 2.00)
- **subprocess** через asyncio
- **filelock** для serializing concurrent LibreOffice calls (LO не любит параллельные запуски с одной home-папкой)

### Поддерживаемые форматы

Вход:
- `.docx`, `.doc`, `.odt`, `.rtf`
- `.xlsx`, `.xls`, `.ods`
- `.pptx`, `.ppt`, `.odp`
- `.txt`, `.csv`

Выход: всегда `.pdf`.

### Опции

```python
class OfficeToPdfOptions(BaseModel):
    # Минимум опций — LibreOffice сам делает почти всё
    quality: int = Field(default=2, ge=1, le=3)  # 1=draft, 2=normal, 3=high
    
    # Для Excel — выбор листов
    sheet_selection: Literal["all", "active", "named"] = "all"
    sheet_names: list[str] | None = None  # для "named"
    
    # Для PowerPoint — слайды на страницу
    slides_per_page: int = Field(default=1, ge=1, le=6)
```

### LibreOffice обёртка

```python
# services/documents/libreoffice.py
import asyncio
import tempfile
from pathlib import Path
from filelock import FileLock

LO_LOCK_PATH = "/tmp/libreoffice.lock"
LO_TIMEOUT_SECONDS = 120

class LibreOfficeConverter:
    """
    Обёртка над `soffice --headless` для конвертации файлов.
    
    LibreOffice не любит параллельные запуски с общим user-profile,
    поэтому используем filelock + временные user-profile папки.
    """
    
    async def convert_to_pdf(self, input_data: bytes, input_ext: str) -> bytes:
        """
        Конвертирует офисный файл в PDF.
        
        Args:
            input_data: байты исходного файла
            input_ext: расширение (".docx", ".xlsx", ...)
        
        Returns:
            байты PDF
        """
        with tempfile.TemporaryDirectory() as tmpdir:
            tmpdir = Path(tmpdir)
            input_path = tmpdir / f"input{input_ext}"
            output_dir = tmpdir / "out"
            output_dir.mkdir()
            user_profile = tmpdir / "profile"
            
            input_path.write_bytes(input_data)
            
            # FileLock — чтобы параллельные задачи не сталкивались
            with FileLock(LO_LOCK_PATH, timeout=30):
                proc = await asyncio.create_subprocess_exec(
                    "soffice",
                    "--headless",
                    "--norestore",
                    "--nofirststartwizard",
                    f"-env:UserInstallation=file://{user_profile}",
                    "--convert-to", "pdf",
                    "--outdir", str(output_dir),
                    str(input_path),
                    stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.PIPE,
                )
                
                try:
                    stdout, stderr = await asyncio.wait_for(
                        proc.communicate(),
                        timeout=LO_TIMEOUT_SECONDS,
                    )
                except asyncio.TimeoutError:
                    proc.kill()
                    raise PdfProcessingError("LibreOffice timeout")
                
                if proc.returncode != 0:
                    raise PdfProcessingError(
                        f"LibreOffice failed: {stderr.decode()[:500]}"
                    )
                
                # LO кладёт результат в outdir с тем же базовым именем
                pdf_files = list(output_dir.glob("*.pdf"))
                if not pdf_files:
                    raise PdfProcessingError("LibreOffice produced no output")
                
                return pdf_files[0].read_bytes()
```

**Важно про concurrency:** Если в очереди много задач, они будут идти последовательно (из-за FileLock). На прод можно держать несколько Celery worker'ов на разных машинах, или использовать DocumentConverter daemon. Сейчас простой подход — норм.

### Сервис

```python
class OfficeToPdfService(PdfToolService[OfficeToPdfOptions, OfficeToPdfResult]):
    tool_slug = "office-to-pdf"
    
    SUPPORTED_EXTENSIONS = {
        ".docx", ".doc", ".odt", ".rtf",
        ".xlsx", ".xls", ".ods",
        ".pptx", ".ppt", ".odp",
        ".txt", ".csv",
    }
    
    def __init__(self, storage, db, converter: LibreOfficeConverter):
        super().__init__(storage, db)
        self.converter = converter
    
    async def _process(
        self, 
        files: list[bytes], 
        options: OfficeToPdfOptions,
        file_metadata: list[FileMetadata],  # включая оригинальные имена для расширений
    ) -> tuple[bytes, OfficeToPdfResult]:
        if len(files) != 1:
            raise InvalidInputError("Один файл за раз")
        
        ext = Path(file_metadata[0].filename).suffix.lower()
        if ext not in self.SUPPORTED_EXTENSIONS:
            raise InvalidInputError(f"Unsupported format: {ext}")
        
        pdf_data = await self.converter.convert_to_pdf(files[0], ext)
        
        # Получим количество страниц для UI
        reader = pypdf.PdfReader(io.BytesIO(pdf_data))
        
        return pdf_data, OfficeToPdfResult(
            input_format=ext.lstrip("."),
            output_pages=len(reader.pages),
        )
```

### UI

```typescript
// apps/web/src/tools/office-to-pdf.tsx

const ACCEPTED_EXTENSIONS = [
  ".docx", ".doc", ".odt", ".rtf",
  ".xlsx", ".xls", ".ods",
  ".pptx", ".ppt", ".odp",
  ".txt", ".csv",
];

export default function OfficeToPdfPage() {
  const manifest = getToolBySlug("office-to-pdf")!;
  
  return (
    <PdfToolTemplate
      manifest={manifest}
      upload={{
        accept: ACCEPTED_EXTENSIONS,
        maxFiles: 1,
        maxSize: 100 * 1024 * 1024,
      }}
      defaultOptions={{ quality: 2, sheet_selection: "all", slides_per_page: 1 }}
      optionsForm={OfficeToPdfOptionsForm}
    />
  );
}
```

В options form можно отображать опции **условно** в зависимости от типа файла:
- Если `.xlsx`/`.xls`/`.ods` — показывать sheet_selection
- Если `.pptx`/`.ppt`/`.odp` — показывать slides_per_page
- Иначе — только quality

Тип файла известен после загрузки (из расширения).

### Тестовые фикстуры

Создай **простые** office-файлы для тестов:
- `sample.docx` — небольшой Word-документ с текстом, изображением, таблицей
- `sample.doc` — старый формат для проверки legacy support
- `sample.xlsx` — таблица 10x10 с числами и формулами
- `sample.pptx` — 3 слайда

Создай через python-docx, openpyxl, python-pptx программно в скрипте `tests/fixtures/office/generate.py`.

### Манифест

```typescript
// packages/tools-registry/src/manifests/documents/office-to-pdf.ts
export const officeToPdfManifest: ToolManifest = {
  slug: "office-to-pdf",
  category: "documents",
  names: {
    ru: "Office → PDF",
    en: "Office to PDF",
  },
  descriptions: {
    ru: "Word, Excel, PowerPoint в PDF",
    en: "Convert Word, Excel, PowerPoint to PDF",
  },
  icon: "FileText",
  tags: [
    "office", "docx", "xlsx", "pptx", "word", "excel", "powerpoint",
    "офис", "ворд", "эксель", "пдф",
  ],
  requiresBackend: true,
  addedAt: "2026-01-01",
};
```

## Тесты

### Integration

- DOCX с текстом, картинкой, таблицей → PDF, проверка `pages > 0`
- DOC (старый формат) → PDF (legacy форматы важны для офисов)
- XLSX с одним листом → PDF с одной страницей
- XLSX с несколькими листами → PDF с несколькими страницами
- PPTX с 3 слайдами → PDF с 3 страницами (или меньше при slides_per_page > 1)
- Битый .docx → PdfProcessingError с понятным текстом
- Параллельные запросы (10 одновременно) — все успешно проходят благодаря FileLock (но медленно)
- LibreOffice timeout (например, очень большой файл с timeout=5 сек в тесте) → таймаут-ошибка

### Performance smoke

В тестах **не нужно** замерять прод-перфоманс, но запиши в README ожидаемое:
- DOCX 1 страница: ~3-5 сек
- XLSX с 10 листами: ~5-10 сек
- PPTX 20 слайдов: ~10-20 сек

## Definition of Done

- [ ] `/tools/office-to-pdf` принимает все указанные форматы
- [ ] Загрузка .docx → PDF за < 10 сек на тестовом файле
- [ ] Загрузка .xlsx → PDF (несколько листов = несколько страниц)
- [ ] Загрузка .pptx → PDF
- [ ] LibreOffice вызывается через FileLock — параллельные задачи не падают
- [ ] Невалидный/битый файл → пользовательская ошибка с понятным текстом
- [ ] Превью результата (первая страница) показывается перед скачиванием
- [ ] Integration-тесты зелёные
- [ ] Манифест в реестре, инструмент на главной
- [ ] Аналитика: метаданные `{input_format, output_pages, file_size_kb}` (без имён файлов!)
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не запускай `soffice` без `-env:UserInstallation` — это тормозит и ломает параллельность
- ❌ Не используй `os.system` или sync subprocess — только async
- ❌ Не игнорируй stderr LibreOffice — логируй в error_logs
- ❌ Не доверяй MIME-типу от пользователя — определяй формат по расширению + magic bytes (если возможно)
- ❌ Не оставляй timeout по умолчанию — ставь 120s, иначе worker может зависнуть навсегда
- ❌ Не используй один user-profile на все запросы — делай tempdir на каждый

## Когда задача готова

1. Демо: загрузить .docx → получить PDF за несколько секунд
2. Демо: загрузить .xlsx с формулами → получить корректно отрендеренный PDF
3. Демо параллельности: запустить 3 задачи одновременно — все успешно
4. Покажи Integration-тесты
5. Обнови CLAUDE.md и PROGRESS.md
6. **Стоп** — жди review
