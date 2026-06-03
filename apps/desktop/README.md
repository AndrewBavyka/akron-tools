# @browserytools/desktop

Десктоп-обёртка на **Tauri 2** (Windows 11 + macOS) над веб-приложением `apps/web`. Логика — в `apps/web`; здесь только нативное окно, диалоги файлов и интеграция с ОС.

## Требования

**macOS:**

- **Xcode Command Line Tools**: `xcode-select --install`
- **Rust** (stable): `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh`

**Windows 11:**

- **Visual Studio C++ Build Tools** (workload «Desktop development with C++»)
- **Rust** (stable): установить с https://rustup.rs
- **WebView2** уже встроен в Windows 11 — ставить не нужно

## Разработка

```bash
npm run dev -w apps/desktop          # Vite + окно Tauri (thick, по умолчанию)
npm run dev:remote -w apps/desktop   # thin: открыть удалённый URL (TAURI_REMOTE_URL)
```

`tauri dev` сам поднимает фронтенд (`beforeDevCommand`) и открывает окно на `http://localhost:5173`.

## Сборка релиза

```bash
npm run build:mac -w apps/desktop        # macOS (Apple Silicon) → .app/.dmg
npm run build:mac-intel -w apps/desktop  # macOS (Intel)
npm run build:win -w apps/desktop        # Windows → .msi/.exe (запускать на Windows)
```

Кросс-компиляция Win↔Mac штатно не поддерживается — собирай на целевой ОС.

## Подпись и нотаризация

Сейчас сборки **без подписи**. Code-signing (Windows) и подпись + нотаризация (macOS) — на стороне **IT-отдела**, агент это не настраивает (сертификаты в репозиторий не кладём). Без подписи при первом запуске: на **macOS** — правый клик по приложению → «Open» (Gatekeeper); на **Windows** — предупреждение SmartScreen. Подробнее — в [docs/architecture/tauri.md](../../docs/architecture/tauri.md).

## Чек-лист ручной проверки на Mac

- [ ] `npm run dev -w apps/desktop` открывает окно с главной страницей
- [ ] Тема окна следует системной (светлая/тёмная)
- [ ] `saveFile()` из инструмента открывает нативный диалог сохранения
- [ ] Положение и размер окна сохраняются между запусками
