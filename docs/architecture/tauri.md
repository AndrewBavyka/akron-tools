# Tauri: десктоп-обёртка

`apps/desktop` — тонкая обёртка Tauri 2 над `apps/web`. UI и логика живут в вебе; Tauri добавляет нативное окно, диалоги файлов и доступ к ОС через плагины.

## Режимы: Thick и Thin

**Thick (по умолчанию).** Фронтенд (`apps/web/dist`) зашивается в установщик. Приложение работает офлайн, открывает локальный HTML. Основной режим раздачи через AD (.msi/.dmg).

**Thin (через env).** Если задана переменная `TAURI_REMOTE_URL`, окно открывает удалённый интерфейс вместо зашитого. Удобно для тестирования pre-prod билдов на пользователях:

```bash
TAURI_REMOTE_URL=https://tools.holding.local npm run dev:remote -w apps/desktop
```

Реализация — в `src-tauri/src/lib.rs` (`setup`): читаем env и при наличии вызываем `window.navigate(...)`.

## Связь с backend (FastAPI)

Фронтенд общается с API обычным `fetch` (см. `apps/web/src/lib/api.ts`). В **thin**-режиме базовый URL абсолютный (тот же домен, что и удалённый интерфейс); в **thick** базовый URL задаётся через `VITE_API_URL` на этапе сборки веба. CSP в `tauri.conf.json` (`app.security.csp`) разрешает `connect-src` к API (`http://localhost:8000`, `https://*.holding.local`); свои источники для IPC Tauri добавляет к CSP автоматически.

## Безопасность (Tauri 2 capabilities)

Права описаны в `src-tauri/capabilities/`:

- `default.json` — core, os, process, window-state, открытие внешних ссылок (`shell:allow-open`).
- `files.json` — диалоги (`dialog`) и доступ `fs` **строго** к `$DOWNLOAD`, `$TEMP`, `$APPCACHE`. Никаких wildcard и доступа ко всему `$HOME`.

Файловые операции инструментов идут через `@browserytools/ui` (`native/files.ts`): в Tauri — нативный диалог и `fs`, в браузере — обычная загрузка. Поэтому код инструментов не знает, где он выполняется (`isTauri()` / `getPlatform()`). Замечание: из-за строгого scope нативное сохранение работает в пределах Downloads/Temp/AppCache; расширение scope требует согласования по безопасности.

## Code-signing и нотаризация — TODO для IT

Сейчас сборки без подписи. Это **зона ответственности IT-отдела**, не агента:

- **Windows**: корпоративный code-signing сертификат для `.msi`/`.exe` (без него SmartScreen предупреждает даже при AD-раздаче).
- **macOS**: подпись Developer ID + нотаризация Apple (без них — «правый клик → Open»).

Сертификаты в репозиторий не коммитим. Пайплайн сборки с подписью IT настроит отдельно (в обычном CI `tauri build` без подписи не запускаем).

## Платформенные особенности

- **Windows 11**: эффект **Mica** (`windowEffects`), тёмная/светлая шапка по системе.
- **macOS**: нативный тайтлбар, `minimumSystemVersion` 11.0; vibrancy можно добавить позже.
