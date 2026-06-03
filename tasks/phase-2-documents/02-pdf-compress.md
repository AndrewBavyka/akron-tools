# Задача 2.02: Сжатие PDF

## Цель

Реализовать сжатие PDF-файла — одна из самых востребованных операций iLovePDF. Поддержать несколько уровней сжатия с понятной обратной связью пользователю (исходный/итоговый размер, % сжатия).

## Контекст

- Базовый паттерн PDF-инструментов отработан (merge/split/rotate работают)
- Используем `pikepdf` (под капотом QPDF) + `ghostscript` (для агрессивного режима)
- В реестре уже должен быть манифест `pdf-compress` — если нет, добавь

## ⚠️ Важно

- Только **HeroUI v3** для UI
- Следуй паттерну из `PdfToolService` (см. CLAUDE.md, наследуй базовый класс)
- Используй `PdfToolTemplate` для страницы
- Трекай через `analytics.trackTool('pdf-compress')`

## Что должно появиться

```
apps/api/src/api/
├── services/documents/
│   └── pdf_compress.py
├── schemas/documents.py             (+ PdfCompressOptions)
├── routers/documents/
│   └── pdf_compress.py
└── tasks/documents/
    └── registry.py                  (зарегистрировать pdf-compress)

apps/web/src/tools/
└── pdf-compress.tsx

apps/api/tests/integration/documents/
└── test_pdf_compress.py
```

## Технические требования

### Уровни сжатия

```python
class CompressionLevel(str, Enum):
    LOW = "low"                # минимум потери качества, ~10-30% сжатия
    MEDIUM = "medium"          # сбалансированно, ~30-60% сжатия
    HIGH = "high"              # агрессивно, ~50-80% сжатия, заметная потеря
    EXTREME = "extreme"        # максимум, через ghostscript /screen
```

### Опции

```python
class PdfCompressOptions(BaseModel):
    level: CompressionLevel = CompressionLevel.MEDIUM
    
    # Дополнительные опции:
    remove_metadata: bool = False         # удалить EXIF, авторов, ключевые слова
    optimize_images: bool = True          # пережать встроенные изображения
    grayscale: bool = False               # конвертировать в grayscale (агрессивное сжатие)
```

### Реализация сервиса

```python
class PdfCompressService(PdfToolService[PdfCompressOptions, PdfCompressResult]):
    tool_slug = "pdf-compress"
    
    async def _process(
        self, 
        files: list[bytes], 
        options: PdfCompressOptions,
    ) -> tuple[bytes, PdfCompressResult]:
        if len(files) != 1:
            raise InvalidInputError("Сжатие работает с одним файлом")
        
        input_data = files[0]
        input_size = len(input_data)
        
        if options.level == CompressionLevel.EXTREME:
            output_data = await self._compress_with_ghostscript(input_data, options)
        else:
            output_data = await self._compress_with_pikepdf(input_data, options)
        
        # Если итог больше или равен — вернуть исходник
        if len(output_data) >= input_size:
            output_data = input_data
        
        return output_data, PdfCompressResult(
            input_size=input_size,
            output_size=len(output_data),
            compression_ratio=round((1 - len(output_data) / input_size) * 100, 1),
        )
    
    async def _compress_with_pikepdf(self, data: bytes, opts: PdfCompressOptions) -> bytes:
        """Использует pikepdf для оптимизации структуры."""
        import pikepdf
        
        with pikepdf.open(io.BytesIO(data)) as pdf:
            if opts.remove_metadata:
                # Удалить /Info, /Metadata stream
                ...
            
            if opts.optimize_images:
                # Перебор всех XObject типа Image, пережатие через PIL
                # См. примеры в документации pikepdf
                ...
            
            if opts.grayscale:
                # Перевод цветовых пространств — сложнее, используй PIL для изображений
                ...
            
            output = io.BytesIO()
            pdf.save(
                output,
                compress_streams=True,
                stream_decode_level=pikepdf.StreamDecodeLevel.generalized,
                object_stream_mode=pikepdf.ObjectStreamMode.generate,
                recompress_flate=True,
            )
            return output.getvalue()
    
    async def _compress_with_ghostscript(self, data: bytes, opts: PdfCompressOptions) -> bytes:
        """Использует ghostscript для агрессивного сжатия (вызов subprocess)."""
        # gs -sDEVICE=pdfwrite -dPDFSETTINGS=/screen -o output.pdf input.pdf
        # PDFSETTINGS:
        #   /screen   — самое маленькое (72 dpi)
        #   /ebook    — баланс (150 dpi)
        #   /printer  — высокое качество
        #   /prepress — печатное качество
        ...
```

### Реализация через subprocess (ghostscript)

```python
async def _compress_with_ghostscript(self, data: bytes, opts: PdfCompressOptions) -> bytes:
    import asyncio
    import tempfile
    
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as input_file:
        input_file.write(data)
        input_path = input_file.name
    
    output_path = input_path.replace(".pdf", "-out.pdf")
    
    try:
        gs_setting = "/screen"  # самое агрессивное
        proc = await asyncio.create_subprocess_exec(
            "gs",
            "-sDEVICE=pdfwrite",
            "-dCompatibilityLevel=1.4",
            f"-dPDFSETTINGS={gs_setting}",
            "-dNOPAUSE", "-dQUIET", "-dBATCH",
            f"-sOutputFile={output_path}",
            input_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        
        stdout, stderr = await asyncio.wait_for(proc.communicate(), timeout=60)
        
        if proc.returncode != 0:
            raise PdfProcessingError(
                f"Ghostscript failed: {stderr.decode()[:500]}"
            )
        
        with open(output_path, "rb") as f:
            return f.read()
    finally:
        # Cleanup
        Path(input_path).unlink(missing_ok=True)
        Path(output_path).unlink(missing_ok=True)
```

### Frontend

`apps/web/src/tools/pdf-compress.tsx`:

```typescript
const PdfCompressOptionsForm: React.FC<OptionsFormProps<PdfCompressOptions>> = (props) => (
  <Card>
    <CardBody className="space-y-4">
      <RadioGroup
        label={t("compress.level")}
        value={props.value.level}
        onValueChange={(v) => props.onChange({ ...props.value, level: v as CompressionLevel })}
      >
        <Radio value="low">{t("compress.levels.low")} — {t("compress.levels.low_desc")}</Radio>
        <Radio value="medium">{t("compress.levels.medium")} — ...</Radio>
        <Radio value="high">{t("compress.levels.high")} — ...</Radio>
        <Radio value="extreme">{t("compress.levels.extreme")} — ...</Radio>
      </RadioGroup>
      
      <Divider />
      
      <Checkbox isSelected={props.value.optimize_images} ...>
        {t("compress.optimize_images")}
      </Checkbox>
      <Checkbox isSelected={props.value.remove_metadata} ...>
        {t("compress.remove_metadata")}
      </Checkbox>
      <Checkbox isSelected={props.value.grayscale} ...>
        {t("compress.grayscale")}
      </Checkbox>
    </CardBody>
  </Card>
);
```

В результате (`ResultPanel`) показать:
- Исходный размер (например, "5.2 MB")
- Итоговый размер ("2.1 MB")
- Процент сжатия ("Сжато на 60%")
- HeroUI `Progress` с визуализацией соотношения
- Кнопка "Скачать"

### Локализация — пример строк

```json
// locales/ru/tools.json
{
  "compress": {
    "title": "Сжать PDF",
    "level": "Уровень сжатия",
    "levels": {
      "low": "Низкий",
      "low_desc": "Минимальная потеря качества",
      "medium": "Средний",
      "medium_desc": "Рекомендуемый",
      "high": "Высокий",
      "high_desc": "Заметная потеря качества",
      "extreme": "Экстремальный",
      "extreme_desc": "Только для веба"
    },
    "optimize_images": "Пережать изображения",
    "remove_metadata": "Удалить метаданные",
    "grayscale": "В чёрно-белый",
    "result": {
      "compressed": "Сжато на {{percent}}%",
      "size_change": "{{from}} → {{to}}"
    }
  }
}
```

## Тесты

### Integration

- Каждый уровень сжатия даёт меньший файл (или равный — для уже сжатого PDF)
- Все опции отдельно работают (optimize_images, remove_metadata, grayscale)
- Encrypted PDF → ошибка с понятным кодом
- Если результат больше входа → возвращаем входной файл (не делаем хуже)
- Ghostscript timeout: даже если процесс зависнет, не блокирует worker дольше 60 сек

### Unit

- Расчёт compression_ratio правильный
- Парсинг опций валидируется (например, опции с разными типами)

## Definition of Done

- [ ] Открыть `/tools/pdf-compress`: загрузить PDF, выбрать уровень, скачать сжатый
- [ ] В результате видно сравнение размеров и процент сжатия
- [ ] Все 4 уровня работают, на тестовом PDF (например, 5MB с фотками) дают разные итоговые размеры
- [ ] `remove_metadata` реально удаляет (проверить через `pdfinfo`)
- [ ] `grayscale` конвертирует
- [ ] Если результат больше — возвращается исходник + UI показывает "Уже сжато"
- [ ] Integration-тесты зелёные
- [ ] Манифест `pdf-compress` появился в реестре (или unhidden)
- [ ] Инструмент показывается на главной
- [ ] Локализация RU/EN
- [ ] Аналитика трекает использование с metadata `{level, optimize_images, ...}` (без названия файла!)
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не вызывай `gs` через `os.system()` или `subprocess.run()` — только async через `asyncio.create_subprocess_exec`
- ❌ Не вычисляй compression_ratio на фронте — это бэк-задача
- ❌ Не клади tempfile в `/tmp` без cleanup в finally — diskspace leak
- ❌ Не доверяй пользовательскому MIME — проверяй magic bytes
- ❌ Не теряй информацию о ошибках ghostscript — логируй stderr в error_logs

## Когда задача готова

1. Демо: загрузка PDF 5MB → сжатие → видимый эффект (например, до 2 MB)
2. Демо: загрузка уже сжатого PDF → "Уже сжато"
3. Покажи тесты
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
