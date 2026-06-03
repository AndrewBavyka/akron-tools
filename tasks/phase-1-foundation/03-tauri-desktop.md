# Задача 03: Tauri 2 десктопная обёртка (Windows + macOS)

## Цель

Настроить Tauri 2 как кросс-платформенную обёртку над веб-приложением. На выходе — рабочие сборки .msi (Windows 11) и .dmg (macOS) с нативными диалогами файлов и переключением темы по системе.

## Контекст

- Веб-приложение уже работает (см. CLAUDE.md "Что готово")
- Целевые платформы — Windows 11 и macOS
- Логика приложения остаётся в `apps/web` — Tauri только окно вокруг

## Что должно появиться

```
apps/desktop/
├── package.json
├── README.md                    (инструкции по сборке на Win и Mac)
├── src-tauri/
│   ├── Cargo.toml
│   ├── tauri.conf.json
│   ├── build.rs
│   ├── icons/                   (иконки для всех платформ)
│   │   ├── 32x32.png
│   │   ├── 128x128.png
│   │   ├── 128x128@2x.png
│   │   ├── icon.ico             (Windows)
│   │   └── icon.icns            (macOS)
│   ├── capabilities/
│   │   ├── default.json         (минимальные права)
│   │   └── files.json           (отдельные права для file dialogs)
│   └── src/
│       ├── main.rs
│       └── lib.rs               (если нужны команды)
├── .gitignore                   (target/, dist/)
└── scripts/
    ├── generate-icons.sh        (если хочется)
    └── build-all.sh             (сборка под обе платформы)

packages/ui/src/native/
├── index.ts                     (публичный API)
├── detection.ts                 (isTauri, getPlatform)
├── files.ts                     (saveFile, openFile с fallback на browser)
└── window.ts                    (set title, set theme — если нужны)
```

## Технические требования

### Версии
- **Tauri 2.x** stable
- Rust stable toolchain (для разработки)
- WebView2 на Windows 11 уже есть из коробки — нужны только Visual Studio Build Tools
- На macOS нужен Xcode Command Line Tools

### Два режима работы

**Thick** (по умолчанию): фронт зашит в установщик
- Скрипт сборки: `npm run build -w apps/web` → берём `apps/web/dist` → бандлим в .exe/.app
- Работает без сети, открывает локальный HTML

**Thin** (через env): открывает URL
- Переменная окружения `TAURI_REMOTE_URL=https://tools.holding.local`
- .exe просто WebView на удалённый URL
- Удобно для тестирования pre-prod билдов на пользователях

Реализация: в `tauri.conf.json` поле `app.windows[0].url` смотрит на env-переменную при сборке, fallback — относительный путь к `dist/index.html`.

### tauri.conf.json — ключевые настройки

```json
{
  "$schema": "../node_modules/@tauri-apps/cli/config.schema.json",
  "productName": "BrowseryTools",
  "version": "0.1.0",
  "identifier": "com.holding.browserytools",
  "build": {
    "beforeDevCommand": "npm run dev -w apps/web",
    "beforeBuildCommand": "npm run build -w apps/web",
    "devUrl": "http://localhost:5173",
    "frontendDist": "../../apps/web/dist"
  },
  "app": {
    "windows": [
      {
        "title": "BrowseryTools",
        "width": 1280,
        "height": 800,
        "minWidth": 900,
        "minHeight": 600,
        "decorations": true,
        "fullscreen": false,
        "transparent": false,
        "windowEffects": {
          "effects": ["mica"],
          "state": "active"
        }
      }
    ],
    "security": {
      "csp": "default-src 'self'; ... (заполни строго)"
    }
  },
  "bundle": {
    "active": true,
    "targets": ["msi", "nsis", "dmg", "app"],
    "icon": [...],
    "publisher": "Holding Name (заменить на реальное)"
  }
}
```

**Windows-specific:**
- Mica effect (только Win11)
- Тёмная/светлая шапка по системе

**macOS-specific** через `tauri.conf.json` секцию `bundle.macOS`:
- `minimumSystemVersion`: например 11.0
- `dmg.background`: можно настроить позже
- Vibrancy эффекты через `window.titleBarStyle` и hidden inset

### Плагины Tauri
Подключи:
- `@tauri-apps/plugin-dialog` — нативные file save/open
- `@tauri-apps/plugin-shell` — открыть URL во внешнем браузере
- `@tauri-apps/plugin-fs` — со **строгим** scope (только tmp, не весь $HOME!)
- `@tauri-apps/plugin-os` — определение платформы
- `@tauri-apps/plugin-process` — exit/relaunch
- `@tauri-apps/plugin-window-state` — запоминать положение и размер окна

### Capabilities (Tauri 2 security model)
Тщательно настрой `capabilities/default.json`:
- Разрешения на конкретные команды плагинов
- Никакого `"all"` permission — только то, что реально нужно
- `fs` ограничь scope: `$APPCACHE`, `$DOWNLOAD`, `$TEMP`

### CSP (Content Security Policy)
Для thick-режима: `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' http://localhost:8000 https://*.holding.local`

Для thin-режима CSP диктует сервер.

### Native-обёртка в packages/ui/src/native/

**Цель:** код инструментов не должен знать, в браузере он или в Tauri. Один API для обеих сред.

```typescript
// detection.ts
export const isTauri = (): boolean => 
  "__TAURI_INTERNALS__" in window;

export type Platform = "windows" | "macos" | "web";

export const getPlatform = async (): Promise<Platform> => {
  if (!isTauri()) return "web";
  const { platform } = await import("@tauri-apps/plugin-os");
  const p = await platform();
  return p === "macos" ? "macos" : "windows";
};
```

```typescript
// files.ts
export interface SaveFileOptions {
  blob: Blob;
  defaultName: string;
  filters?: { name: string; extensions: string[] }[];
}

export const saveFile = async (opts: SaveFileOptions): Promise<void> => {
  if (isTauri()) {
    // Использовать @tauri-apps/plugin-dialog .save() и @tauri-apps/plugin-fs writeFile
  } else {
    // Browser fallback: создать <a> с href=URL.createObjectURL(blob)
  }
};

export const openFile = async (
  accept: string[]
): Promise<File | null> => {
  if (isTauri()) {
    // Native dialog → readFile → создаём File
  } else {
    // <input type="file"> через скрытый input
  }
};
```

Покрой тестами Vitest (моки `__TAURI_INTERNALS__`).

### Скрипты в apps/desktop/package.json
```json
{
  "scripts": {
    "dev": "tauri dev",
    "dev:remote": "TAURI_REMOTE_URL=http://localhost:5173 tauri dev",
    "build": "tauri build",
    "build:win": "tauri build --target x86_64-pc-windows-msvc",
    "build:mac": "tauri build --target aarch64-apple-darwin",
    "build:mac-intel": "tauri build --target x86_64-apple-darwin"
  }
}
```

### README.md в apps/desktop
Должен описывать:
- Что нужно установить на Windows (VS Build Tools, Rust, WebView2 — но он уже на Win11)
- Что нужно на macOS (Xcode CLT, Rust)
- Как запустить dev
- Как собрать релизный билд под каждую платформу
- Известные особенности: подпись, нотаризация (на macOS), code-signing на Win — это пока **на стороне IT**, агент это **не настраивает**

### Документация в docs/architecture/tauri.md
Опиши:
- Thick vs Thin режимы и когда что использовать
- Как Tauri общается с FastAPI (через обычный fetch — в thin URL абсолютный, в thick — конфигурируется через env при сборке)
- Что делать с code-signing и нотаризацией (TODO для IT, не задача агента)
- Особенности macOS: при первом запуске пользователю надо "правый клик → Open" если не подписано

### Тестирование
Поскольку у разработчика только один Mac, тесты в основном на Win:
- Vitest для `native/` обёрток (моки `__TAURI__`)
- Smoke test: после `tauri dev` приложение запускается и видит главную
- Ручной checklist в README.md для Mac-тестировщика

## Что НЕ входит в эту задачу

- ❌ Code-signing и нотаризация — это IT (упомяни в README что готово к подключению, но сейчас unsigned)
- ❌ Auto-updater — добавим позже
- ❌ Deep linking / custom protocol
- ❌ Tray icon
- ❌ Системные уведомления (notifications) — добавим если потребуется

## Definition of Done

- [ ] `npm run dev -w apps/desktop` запускает Tauri-приложение, видна главная из apps/web
- [ ] Переключение темы синхронизировано с системой
- [ ] `npm run build:win` (на Windows) создаёт .msi
- [ ] `npm run build:mac` (на Mac) создаёт .dmg
- [ ] Через native-обёртку `saveFile()`: в Tauri открывается нативный диалог, в браузере (если запустить веб напрямую) — обычный download
- [ ] `isTauri()` и `getPlatform()` корректно работают в обеих средах
- [ ] CSP настроен, в DevTools нет CSP warnings
- [ ] Mica effect виден на Windows 11
- [ ] На macOS окно выглядит нативно (тайтлбар, vibrancy если включён)
- [ ] Размеры/позиция окна сохраняются между запусками (plugin-window-state)
- [ ] capabilities/*.json содержат **только** нужные разрешения, нет wildcard'ов
- [ ] README в apps/desktop содержит реальные инструкции
- [ ] docs/architecture/tauri.md содержит реальную документацию
- [ ] Тесты native-обёрток зелёные
- [ ] CLAUDE.md обновлён в "Что готово"
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не включай `withGlobalTauri: true` — это снижает безопасность
- ❌ Не используй `fs.readFile` без scope
- ❌ Не делай Tauri-команды на Rust для логики, которая может быть на JS
- ❌ Не подключай code-signing сертификаты в репозиторий
- ❌ Не запускай `tauri build` в CI без подписи — IT настроит pipeline отдельно

## Когда задача готова

1. Скриншот: окно Tauri на Windows и Mac (если есть оба)
2. Покажи что nativная saveFile открывает реальный системный диалог
3. Обнови CLAUDE.md и PROGRESS.md
4. **Стоп** — жди review
