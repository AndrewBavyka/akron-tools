# Progress Tracker

Этот файл — **источник истины** о том, что сделано и что следующее.

**Правила обновления:**

- Когда задача полностью закрыта (все DoD пройдены, тесты зелёные, обновлён CLAUDE.md), **отметь `[x]` и добавь дату**
- Не отмечай задачу заранее или частично
- Если задача застряла на вопросе к разработчику — оставь `[ ]` и добавь под ней комментарий `> ⏸ Ждёт: ...`

---

## Phase 1: Фундамент

> Делать строго по порядку, каждая задача опирается на предыдущие.

- [x] **01** — Монорепо, npm workspaces, линтеры, форматтеры, git hooks ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/01-monorepo-and-tooling.md`
- [x] **02** — Frontend каркас (Vite + React + HeroUI + Tailwind + i18n + routing) ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/02-frontend-web.md`
- [x] **03** — Tauri 2 кросс-платформенная обёртка (Windows + macOS) ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/03-tauri-desktop.md`
- [x] **04** — Backend каркас (FastAPI + PostgreSQL + Redis + MinIO + Celery + auth-stub) ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/04-backend-api.md`
- [x] **05** — Docker Compose для локальной разработки + just-команды ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/05-docker-and-dev-experience.md`
- [x] **06** — Тестовая инфраструктура (Vitest + Playwright + pytest + testcontainers) ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/06-testing.md`
- [x] **07** — Реестр инструментов + shared UI-kit + ToolLayout шаблон ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/07-tools-registry-and-ui-kit.md`
- [x] **08** — Модуль аналитики и логирования ошибок ✅ 2026-06-03
  - 📄 `tasks/phase-1-foundation/08-analytics-and-logging.md`

---

## Phase 2: Документы (клон iLovePDF)

> Phase 1 должна быть полностью закрыта. Задачу 00 делать первой — она задаёт паттерн для остальных.

- [x] **00** — PDF-инфраструктура (общий пайплайн, валидация, шаблон страницы) ✅ 2026-06-03
  - 📄 `tasks/phase-2-documents/00-pdf-infrastructure.md`
- [x] **01** — Базовые операции PDF: merge + split + rotate ✅ 2026-06-03
  - 📄 `tasks/phase-2-documents/01-pdf-basic-operations.md`
- [x] **02** — Сжатие PDF ✅ 2026-06-03
  - 📄 `tasks/phase-2-documents/02-pdf-compress.md`
- [x] **03** — Конвертация PDF ↔ JPG (в обе стороны) ✅ 2026-06-03
  - 📄 `tasks/phase-2-documents/03-pdf-image-conversion.md`
- [ ] **04** — Конвертация Office ↔ PDF (Word/Excel/PowerPoint → PDF)
  - 📄 `tasks/phase-2-documents/04-office-to-pdf.md`
- [ ] **05** — PDF → Word через pdf2docx
  - 📄 `tasks/phase-2-documents/05-pdf-to-word.md`
- [ ] **06** — Защита/снятие защиты PDF + водяные знаки
  - 📄 `tasks/phase-2-documents/06-pdf-security-and-watermark.md`

> ⚠️ Задачи 2.00–2.06 (свой PDF-бэкенд) **устарели** после миграции на drop-in
> архитектуру: PDF-операции теперь закрывает Stirling-PDF (embedded). Финальная
> переформулировка roadmap — отдельным шагом завершения миграции.

---

## Drop-in каталог

- [x] **Tier 1 — Stirling-PDF + CyberChef** ✅ 2026-06-07
- [x] **Tier 2 — Excalidraw + drawio** ✅ 2026-06-07
- [x] **Backend-API сервисы — Gotenberg + rembg** (без карточек в портале) ✅ 2026-06-07
- [ ] **Tier 3 — miniPaint** (свой Dockerfile)
- [ ] **Collabora Online** (нужна WOPI-обёртка — отложено)

---

## Что дальше (preview, не запускать)

См. `tasks/FUTURE_PHASES.md`:

- **Phase 3** — Изображения (фон, сжатие, форматы, ресайз, EXIF, цветокоррекция)
- **Phase 4** — Текст и код (JSON, Markdown, regex, diff, форматтеры)
- **Phase 5** — Данные (QR, штрих-коды, CSV/Excel/JSON, fake data)
- **Phase 6** — Медиа (видео, аудио, запись экрана)
- **Phase 7** — AI-фичи (LiteLLM, суммаризация, перевод, RAG)
- **Phase 8** — Production-deploy (CI/CD, k8s, мониторинг)
