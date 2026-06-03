# Задача 2.06: Защита PDF и водяные знаки

## Цель

Закрыть Phase 2 двумя связанными инструментами:

1. **Защита/снятие защиты** — установка пароля на PDF, снятие пароля
2. **Водяные знаки** — наложение текстового или изображения водяного знака

## ⚠️ Важно

- Только **HeroUI v3** для UI
- Наследуй `PdfToolService`
- Используй `pypdf` для encryption и `pikepdf` для более сложных случаев
- Для водяных знаков: `reportlab` + `pypdf` для overlay
- Аналитика и error logging — стандарт

## Что должно появиться

```
apps/api/src/api/
├── services/documents/
│   ├── pdf_protect.py               (encrypt/decrypt)
│   └── pdf_watermark.py
├── schemas/documents.py             (+ опции)
├── routers/documents/
│   ├── pdf_protect.py
│   └── pdf_watermark.py
└── tasks/documents/registry.py      (зарегистрировать оба)

apps/web/src/tools/
├── pdf-protect.tsx
├── pdf-unlock.tsx                   (отдельная страница, но общий сервис)
└── pdf-watermark.tsx

packages/tools-registry/src/manifests/documents/
├── pdf-protect.ts
├── pdf-unlock.ts
└── pdf-watermark.ts

apps/api/tests/integration/documents/
├── test_pdf_protect.py
└── test_pdf_watermark.py
```

## Технические требования

### 1. PDF Protect / Unlock

В iLovePDF это два отдельных инструмента в UI, но в бэке логично объединить — это две стороны одной операции.

**Опции:**

```python
class PdfProtectMode(str, Enum):
    PROTECT = "protect"      # установить пароль
    UNLOCK = "unlock"        # снять пароль

class PdfProtectOptions(BaseModel):
    mode: PdfProtectMode
    
    # Для protect:
    user_password: str | None = None        # для открытия
    owner_password: str | None = None       # для редактирования (опц.)
    permissions: PdfPermissions | None = None
    
    # Для unlock:
    current_password: str | None = None     # текущий пароль для снятия

class PdfPermissions(BaseModel):
    allow_printing: bool = True
    allow_modification: bool = False
    allow_copy: bool = True
    allow_annotation: bool = True
```

**Сервис:**

```python
class PdfProtectService(PdfToolService[PdfProtectOptions, PdfProtectResult]):
    tool_slug = "pdf-protect"  # этот же сервис используется и для pdf-unlock
    
    async def _process(
        self, 
        files: list[bytes], 
        options: PdfProtectOptions,
    ) -> tuple[bytes, PdfProtectResult]:
        if len(files) != 1:
            raise InvalidInputError("Один файл за раз")
        
        if options.mode == PdfProtectMode.PROTECT:
            return await self._protect(files[0], options)
        else:
            return await self._unlock(files[0], options)
    
    async def _protect(self, data: bytes, options: PdfProtectOptions):
        import pypdf
        
        reader = pypdf.PdfReader(io.BytesIO(data))
        
        if reader.is_encrypted:
            raise PdfAlreadyEncryptedError(
                "PDF уже защищён. Сначала снимите защиту."
            )
        
        writer = pypdf.PdfWriter(clone_from=reader)
        
        # AES-256 (самый стойкий из поддерживаемых)
        writer.encrypt(
            user_password=options.user_password,
            owner_password=options.owner_password or options.user_password,
            permissions_flag=self._build_permissions_flag(options.permissions),
            algorithm="AES-256",
        )
        
        output = io.BytesIO()
        writer.write(output)
        
        return output.getvalue(), PdfProtectResult(action="protected")
    
    async def _unlock(self, data: bytes, options: PdfProtectOptions):
        import pypdf
        
        reader = pypdf.PdfReader(io.BytesIO(data))
        
        if not reader.is_encrypted:
            raise PdfNotEncryptedError("PDF не защищён паролем")
        
        if not options.current_password:
            raise InvalidInputError("Введите текущий пароль")
        
        try:
            success = reader.decrypt(options.current_password)
            if success == 0:  # 0 = пароль неверный
                raise WrongPasswordError("Неверный пароль")
        except Exception as e:
            raise WrongPasswordError("Не удалось расшифровать") from e
        
        # Создаём новый PDF без защиты
        writer = pypdf.PdfWriter()
        for page in reader.pages:
            writer.add_page(page)
        
        output = io.BytesIO()
        writer.write(output)
        
        return output.getvalue(), PdfProtectResult(action="unlocked")
```

**Особенности UI:**
- Создай **два отдельных манифеста и страницы**: `pdf-protect` и `pdf-unlock`. Это привычнее пользователям и проще в UX
- Бэк-сервис один, но с двумя endpoint'ами обёртками: `/api/v1/tools/documents/pdf-protect/start` и `/api/v1/tools/documents/pdf-unlock/start`

**UI для protect:**
- HeroUI `Input` для user_password (с переключаемой видимостью)
- HeroUI `Input` для подтверждения пароля
- HeroUI `Accordion` "Расширенные настройки" — owner password, permissions
- HeroUI `Checkbox` группа для permissions
- Валидация: пароль ≥ 6 символов, совпадение с подтверждением

**UI для unlock:**
- HeroUI `Input` для текущего пароля
- При неверном пароле — понятное сообщение, без раскрытия что было правильно

**Безопасность:**
- **Никогда** не логируй пароли в analytics или error_logs
- В metadata события: только факт (success/wrong_password/already_encrypted), не сам пароль
- При записи в error_logs проверь что stack trace не содержит пароля (стрипить из context)

### 2. PDF Watermark

**Опции:**

```python
class WatermarkType(str, Enum):
    TEXT = "text"
    IMAGE = "image"

class WatermarkPosition(str, Enum):
    CENTER = "center"
    TOP_LEFT = "top_left"
    TOP_RIGHT = "top_right"
    BOTTOM_LEFT = "bottom_left"
    BOTTOM_RIGHT = "bottom_right"
    DIAGONAL = "diagonal"      # под углом 45° по центру

class PdfWatermarkOptions(BaseModel):
    type: WatermarkType
    
    # Для TEXT:
    text: str | None = None
    font_size: int = Field(48, ge=10, le=200)
    color: str = "#888888"             # hex
    opacity: float = Field(0.3, ge=0.1, le=1.0)
    
    # Для IMAGE:
    # image приходит как второй файл — обработка отдельным channel
    
    position: WatermarkPosition = WatermarkPosition.DIAGONAL
    pages: list[int] | None = None     # None = все
```

**Сервис:**

```python
class PdfWatermarkService(PdfToolService[PdfWatermarkOptions, PdfWatermarkResult]):
    tool_slug = "pdf-watermark"
    
    async def _process(
        self, 
        files: list[bytes],
        options: PdfWatermarkOptions,
    ) -> tuple[bytes, PdfWatermarkResult]:
        if options.type == WatermarkType.TEXT:
            if len(files) != 1:
                raise InvalidInputError("Один PDF за раз")
            return await self._watermark_text(files[0], options)
        else:
            if len(files) != 2:
                raise InvalidInputError("Нужен PDF и изображение")
            return await self._watermark_image(files[0], files[1], options)
    
    async def _watermark_text(self, pdf_data, options):
        # 1. reportlab создаёт overlay PDF с текстом
        # 2. pypdf накладывает overlay на каждую страницу через page.merge_page()
        
        from reportlab.pdfgen import canvas
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.colors import HexColor
        
        # Создать overlay PDF
        overlay_buffer = io.BytesIO()
        c = canvas.Canvas(overlay_buffer, pagesize=A4)
        c.setFillColor(HexColor(options.color), alpha=options.opacity)
        c.setFont("Helvetica", options.font_size)
        
        # Расчёт позиции
        x, y, rotation = self._calculate_position(options.position, A4, options.font_size)
        
        c.saveState()
        c.translate(x, y)
        c.rotate(rotation)
        c.drawString(0, 0, options.text)
        c.restoreState()
        c.save()
        
        # Наложить overlay на каждую страницу
        reader = pypdf.PdfReader(io.BytesIO(pdf_data))
        overlay_reader = pypdf.PdfReader(overlay_buffer)
        overlay_page = overlay_reader.pages[0]
        
        writer = pypdf.PdfWriter()
        pages_to_watermark = set(options.pages) if options.pages else None
        
        for i, page in enumerate(reader.pages, start=1):
            if pages_to_watermark is None or i in pages_to_watermark:
                page.merge_page(overlay_page)
            writer.add_page(page)
        
        output = io.BytesIO()
        writer.write(output)
        return output.getvalue(), PdfWatermarkResult(pages_watermarked=...)
```

**Шрифты:**
- Не использовать русский текст с Helvetica — он не поддерживает кириллицу!
- Подключить кириллический шрифт: `DejaVu Sans` или `Liberation Sans` (уже в Dockerfile через `fonts-dejavu`, `fonts-liberation`)
- Регистрировать в reportlab через `pdfmetrics.registerFont(TTFont('DejaVu', '/usr/share/fonts/.../DejaVuSans.ttf'))`

**UI:**
- HeroUI `Tabs`: "Текст" / "Изображение"
- Для текста:
  - HeroUI `Input` для текста (placeholder: "CONFIDENTIAL")
  - HeroUI `Slider` для размера шрифта
  - HeroUI цветовой пикер — **в HeroUI v3 этого нет!** → собирай через `Input type="color"` (нативный HTML) внутри HeroUI `Card`, или **спроси разработчика** про альтернативный подход
  - HeroUI `Slider` для прозрачности
  - HeroUI `Select` для позиции
- Для изображения:
  - Дополнительный FileDropzone для PNG/JPG
  - Превью изображения
  - Те же позиция/прозрачность
- Превью PDF с наложенным watermark'ом — через PDF.js (рендеришь PDF с overlay'ем на canvas)

### Манифесты

```typescript
// pdf-protect.ts
{
  slug: "pdf-protect",
  category: "documents",
  names: { ru: "Защитить PDF", en: "Protect PDF" },
  descriptions: { ru: "Установить пароль на PDF", en: "Set password on PDF" },
  icon: "Lock",
  tags: ["pdf", "protect", "password", "защита", "пароль"],
  requiresBackend: true,
  ...
}

// pdf-unlock.ts
{
  slug: "pdf-unlock",
  category: "documents",
  names: { ru: "Снять защиту PDF", en: "Unlock PDF" },
  descriptions: { ru: "Удалить пароль из PDF", en: "Remove password from PDF" },
  icon: "Unlock",
  tags: ["pdf", "unlock", "password", "снять", "пароль"],
  requiresBackend: true,
  ...
}

// pdf-watermark.ts
{
  slug: "pdf-watermark",
  category: "documents",
  names: { ru: "Водяной знак", en: "Watermark" },
  descriptions: { ru: "Наложить текст или изображение", en: "Add text or image overlay" },
  icon: "Stamp",
  tags: ["pdf", "watermark", "stamp", "водяной знак"],
  requiresBackend: true,
  ...
}
```

## Тесты

### Integration — protect/unlock

- Protect: установка пароля → проверить `is_encrypted = True` в результате
- Protect: попытка открыть результат без пароля → не открывается
- Protect: открытие с правильным паролем → открывается
- Protect: уже защищённый PDF → ошибка
- Unlock: правильный пароль → файл расшифрован
- Unlock: неверный пароль → понятная ошибка
- Unlock: незашифрованный файл → ошибка
- Permissions: запрет на печать → проверка через pypdf
- **Безопасность:** пароли не появляются в error_logs (тест: брось ошибку → проверь что в БД нет пароля)

### Integration — watermark

- Текстовый watermark на все страницы → проверка что текст есть в каждой
- Watermark только на первые 3 страницы → проверка
- Русский текст в watermark → проверка что шрифт подобран корректно
- Image watermark — PNG с альфой → корректное наложение
- Слишком большое изображение → масштабирование, не ломается
- Невалидный hex-цвет → ошибка валидации

### Unit

- Расчёт позиции для всех 6 вариантов
- Парсинг hex-цветов
- Валидация опций

## Definition of Done

- [ ] `/tools/pdf-protect`: установка пароля, проверка что открывается только с паролем
- [ ] `/tools/pdf-unlock`: снятие пароля, проверка что открывается без пароля
- [ ] `/tools/pdf-watermark`: текстовый watermark в 6 позициях + opacity + цвет
- [ ] `/tools/pdf-watermark`: image watermark с PNG/JPG
- [ ] Кириллица в текстовом watermark работает (шрифт DejaVu или Liberation)
- [ ] Превью результата (через PDF.js) показывается перед скачиванием
- [ ] Пароли не логируются нигде
- [ ] Integration-тесты зелёные
- [ ] Все 3 манифеста в реестре, все 3 инструмента на главной
- [ ] Аналитика: для protect — только success/error_code (без паролей); для watermark — `{type, position, opacity, pages_watermarked}`
- [ ] `just check` зелёный
- [ ] CLAUDE.md обновлён
- [ ] PROGRESS.md обновлён — это **последняя задача Phase 2**, отметь весь этап

## Анти-паттерны

- ❌ Не логируй пароль ни в каком виде — даже хеш
- ❌ Не возвращай в error message подсказки "был ли пароль близок к правильному"
- ❌ Не используй слабые алгоритмы (RC4, MD5) — только AES-256
- ❌ Не доверяй пользовательскому hex-цвету без валидации (regex `^#[0-9A-Fa-f]{6}$`)
- ❌ Не рисуй кириллицу через Helvetica — будут квадратики
- ❌ Не делай watermark серверным изображением растеризации всего PDF — overlay через merge_page() в pypdf

## Если в HeroUI нет color picker

Сформулируй вопрос разработчику:

```
В HeroUI v3 нет нативного color picker компонента.

Варианты:
1. Использовать HTML <input type="color"> внутри HeroUI Card 
   (минусы: системный стиль, разный по платформам)
2. Использовать react-colorful (headless, не UI) — небольшая либа
3. Сделать ограниченный набор пресет-цветов через HeroUI ButtonGroup 
   (минусы: меньше гибкости)

Что выбираешь?
```

## Когда задача готова

1. Демо protect: PDF → пароль → попытка открыть в браузере → запрос пароля
2. Демо unlock: защищённый → ввод пароля → открывается без пароля
3. Демо watermark: PDF + текст "СЕКРЕТНО" → результат с водяным знаком
4. Демо watermark с картинкой (логотипом)
5. Покажи что пароли не утекают в логи
6. Обнови CLAUDE.md и PROGRESS.md (отметь завершение Phase 2!)
7. **Стоп** — Phase 2 закрыта, ждём решения по Phase 3
