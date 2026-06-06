# browserytools-holding

## Что это

Закрытая корпоративная замена iLovePDF + наборных утилит для офисных сотрудников холдинга (~10k пользователей).

Триггер создания: ИБ заблокировала iLovePDF и аналоги — функционал нужен, но строго внутри контура, без отправки данных наружу.

## Архитектура

- **Монорепо на npm workspaces** (npm 10+, Node 22 LTS): `apps/web`, `apps/desktop` (Tauri), `apps/api` (FastAPI), `packages/ui`, `packages/api-client`, `packages/tools-registry`, `packages/prompts`, `packages/analytics-client`
- **Фронт:** React 19 + TypeScript (strict) + Vite + **HeroUI v3** + Tailwind 4
- **Десктоп:** **Tauri 2 (Windows 11 + macOS)** — тонкая обёртка, веб внутри
- **Бэк:** FastAPI + Pydantic v2 + Celery + Redis + PostgreSQL + MinIO
- **AI (позже):** LiteLLM Proxy → Ollama / vLLM (внутренние)
- **Развёртывание:** через AD-раздачу .msi / .dmg, обновления — через сервер

## Целевые платформы тестирования

- **Windows 11** — основная платформа, 99% пользователей
- **macOS** — несколько Mac у разработки и руководства, тестируем обязательно

## ⚠️ ПРАВИЛА (соблюдать строго)

### Принципы кодстайла

- **SOLID** во всём коде, особенно в сервисах бэкенда
  - SRP: один класс/модуль — одна ответственность
  - OCP: расширение через интерфейсы, не правкой существующего
  - LSP: подклассы взаимозаменяемы
  - ISP: маленькие специфичные интерфейсы
  - DIP: зависим от абстракций, инжектим через DI (FastAPI Depends, проп-инверсия в React)
- **KISS** — простое решение всегда предпочтительнее умного. Если код требует >30 сек объяснения — переписать
- **DRY** — но не догматично. Rule of three: три копипасты — повод абстрагировать
- **ООП-принципы** на бэке: композиция > наследования, immutable по умолчанию (Pydantic, frozen dataclass), инкапсуляция через `_private`

### UI — ЖЕЛЕЗНОЕ ПРАВИЛО

- **Всегда и только HeroUI v3** для всех визуальных компонентов
- **НИКАКИХ** альтернативных UI-библиотек (Radix, shadcn, MUI, Mantine, Ant и т.д.)
- **НИКАКИХ** самописных кнопок/инпутов/карточек/модалок — берём из HeroUI
- Если в HeroUI v3 нужного компонента нет — **ОСТАНОВИСЬ и спроси разработчика**. Варианты, которые он может одобрить:
  1. Скомпоновать из существующих примитивов HeroUI
  2. Дождаться апдейта HeroUI
  3. Минимальный кастом на Tailwind с явным согласованием
- Стилизация только через Tailwind 4 utility-классы + темы HeroUI
- Анимации: если есть в HeroUI — оттуда, если нет — спросить

### Управление зависимостями

- **Точные версии** в `package.json` и `pyproject.toml` — без `^`, `~`, `>=`
- В `.npmrc`: `save-exact=true`, `engine-strict=true`
- Любое добавление новой библиотеки требует упоминания в plan-фазе и согласования

### Запрещено без согласования

- Лезть в продовую инфру (k8s, AD, сертификаты, продовый Keycloak)
- Подключать облачные SaaS (Sentry SaaS, Pinecone, OpenAI API, Vercel и т.д.)
- PyMuPDF/fitz (AGPL — требует юридического согласования)
- Хардкодить промпты для LLM в коде
- Хранить секреты в коде (только env)

## Конвенции

- Все API-эндпоинты OpenAPI-документированы, типы фронта генерируются автоматом через `openapi-typescript`
- Каждый инструмент = манифест в `packages/tools-registry` + route-компонент + (опц.) сервис + (опц.) Celery task + тесты
- i18n: RU по умолчанию + EN, через `i18next` и `react-i18next`. Все пользовательские строки — через `t()`
- Тяжёлые операции — Celery + polling/SSE, никогда не блокируем HTTP-запрос
- Временные файлы в MinIO с TTL 2 часа (cleanup-job каждый час)
- Все user-actions трекаются через `analytics.track()` — это норма, не опция
- Логи структурированные (structlog на бэке, JSON-friendly формат на фронте)
- Commit-сообщения в conventional-commits формате (`feat:`, `fix:`, `chore:` и т.д.)

## Структура проекта (после Phase 1)

```
browserytools-holding/
├── apps/
│   ├── web/                    # Vite + React + HeroUI
│   ├── desktop/                # Tauri 2 (Win + Mac)
│   └── api/                    # FastAPI
├── packages/
│   ├── ui/                     # Shared компоненты на HeroUI
│   ├── api-client/             # Автогенерированный TS-клиент из OpenAPI
│   ├── tools-registry/         # Манифесты инструментов
│   ├── prompts/                # Шаблоны промптов для LLM
│   └── analytics-client/       # Клиент аналитики и error logging
├── infra/
│   ├── docker/                 # Dockerfiles
│   ├── compose/                # docker-compose для локалки
│   └── grafana/                # Dashboards
├── docs/
│   ├── architecture/           # ADR, схемы
│   └── conventions/            # Кодстайл, паттерны
├── tasks/                      # Описания задач Claude Code
├── .github/workflows/          # CI
├── CLAUDE.md                   # ← этот файл
├── PROGRESS.md                 # Чеклист задач
└── README.md
```

## Что готово

_Этот раздел обновляется в конце каждой выполненной задачи. Формат: пункт + дата + короткое описание._

<!-- НАЧАЛО АВТО-ОБНОВЛЯЕМОЙ ЧАСТИ -->

- **01 — Монорепо и tooling** (2026-06-03). npm workspaces (`apps/*`, `packages/*`) +
  Python-приложение `apps/api` на `uv`. Стабы всех воркспейсов с README и манифестами.
  Tooling: TypeScript 6 (strict, `tsconfig.base.json`), ESLint 9 flat-config
  (TS + React + hooks + jsx-a11y, `prettier`-совместимый), Prettier 3, lint-staged 17,
  husky 9 (`pre-commit` → lint-staged, `commit-msg` → commitlint, conventional-commits).
  Python: ruff + mypy(strict) + bandit через `uv`, плюс `.pre-commit-config.yaml`.
  CI (`.github/workflows/ci.yml`: lint + typecheck), `.vscode` (formatOnSave),
  конвенции в `docs/conventions/` (code-style, commits, git-workflow).
  Зелёные: `npm run lint`, `npm run typecheck`, `npm run format:check`.
  - **Версии (latest, по согласованию с разработчиком):** ESLint закреплён на 9.39.4 —
    stable-плагины `eslint-plugin-react`/`jsx-a11y` ещё не объявляют поддержку ESLint 10
    (на 10 были бы peer-warnings). Остальное — актуальный latest (TS 6.0.3, lint-staged 17 и т.д.).
  - **Отложено:** проектный README (по просьбе разработчика — позже; сейчас лежит
    прежний task-package README).

- **02 — Frontend каркас (`apps/web`)** (2026-06-03). Стек: Vite 8, React 19, TypeScript strict,
  HeroUI v3, Tailwind 4, i18n (RU/EN на i18next), TanStack Router (code-based). Реализованы:
  AppShell (шапка, сайдбар, контент), главная (приветствие, поиск, сетка категорий,
  секция «скоро будут»), ErrorBoundary, переключатели темы и языка с сохранением в localStorage.
  Все ресурсы локальные, без CDN. Зелёные: lint / typecheck / build (`apps/web`);
  Lighthouse accessibility = 100.
  - **HeroUI v3 (важно для следующих задач):** ставим `@heroui/react` и `@heroui/styles`
    (не `@heroui/theme`); провайдер не нужен; стили подключаются как `@import "@heroui/styles"`
    после `tailwindcss`; framer-motion не требуется. Темой управляет `src/lib/theme.ts`
    (класс `dark` и `data-theme` на `<html>`), локалью React Aria — `I18nProvider`.
    Компонента `Navbar` в v3 нет — шапка собрана композицией (`<header>` и HeroUI-примитивы),
    по согласованию с разработчиком.
  - В корневой `eslint.config.mjs` добавлено правило `react/prop-types: off` (типы проверяет TypeScript).

- **03 — Tauri 2 десктоп-обёртка (`apps/desktop`)** (2026-06-03). Tauri 2.11 (Windows 11 + macOS)
  как нативное окно над `apps/web`. Плагины: dialog, shell, fs, os, process, window-state.
  Capabilities со строгим scope (`fs` — только `$DOWNLOAD`/`$TEMP`/`$APPCACHE`, без wildcard),
  строгий CSP, Mica (Windows) и нативный тайтлбар (macOS), режимы thick/thin (env `TAURI_REMOTE_URL`).
  Native-обёртки в `@browserytools/ui` (`src/native/`): `isTauri`, `getPlatform`, `saveFile`,
  `openFile` с fallback на браузер — покрыты Vitest (7/7). Документация: `apps/desktop/README.md`,
  `docs/architecture/tauri.md`.
  - **Проверено на macOS:** `cargo check` OK; полная сборка дала `.app` + `.dmg` (9.3 МБ).
    Запуск GUI и интерактив (синхронизация темы, нативные диалоги, Mica, сохранение окна) —
    по ручному чек-листу в README (Mac/Windows); Windows-сборку здесь проверить нельзя.
  - **Rust** ставит разработчик (rustup, 1.96). `Cargo.lock` коммитим; `target/` и `gen/` — в .gitignore.
  - В `packages/ui` заведён минимальный Vitest (happy-dom); полная тест-инфра монорепо — задача 06.

- **04 — Backend каркас (`apps/api`)** (2026-06-03). FastAPI 0.136, SQLAlchemy 2.0 async (asyncpg),
  Celery, Redis, MinIO, Alembic — через `uv` (Python 3.12, src-layout, пакет `api`). Эндпоинты:
  `/health`, `/ready` (503 при недоступности зависимостей), `/auth/me` (заглушка),
  `POST /api/v1/tools/_demo` (upload → MinIO → job → Celery), `GET /api/v1/jobs/{id}`, `/metrics`.
  SOLID: логика в `services/`, хранилище через Protocol `FileStorage` (MinIO и in-memory),
  DI через `Depends`; structlog (JSON/console по env) и request_id-middleware; типизированные
  `DomainError`. Alembic async, миграция 0001 (users, job_status). Auth — заглушка
  `get_current_user`, план OIDC в `routers/auth/README.md`.
  - **Проверено (без Docker):** ruff, `mypy --strict` (34 файла), unit-тесты 2/2,
    генерация OpenAPI (6 путей), `uvicorn` стартует, `/health`=200, `/ready`=503 (деградация).
  - **Отложено до Docker (задача 05 / вручную):** integration-тесты (testcontainers) написаны,
    но пропускаются без Docker; `alembic upgrade head`, демо-пайплайн и Celery-воркер требуют
    запущенного Docker daemon.
  - Версии latest: fastapi 0.136.3, sqlalchemy 2.0.50, celery 5.6.3; redis 5.3.1 (capped под celery/kombu).

- **05 — Docker Compose и dev-команды** (2026-06-03). `infra/compose/docker-compose.yml`
  (PostgreSQL 17, Redis 7, MinIO) с healthcheck'ами и автосозданием бакетов
  (`browserytools-files`, `browserytools-temp`); опциональный `docker-compose.ai.yml`
  (Ollama, LiteLLM) под профилем `ai`. Корневой `justfile`: install, up/up-ai/down/nuke,
  dev (api+worker+web), db-migrate/make/reset/shell, lint/fmt/typecheck/test/check, clean.
  Корневой README с quickstart и таблицей портов; init-скрипты (расширения PG, бакеты MinIO).
  - **Проверено вживую (Docker запущен):** `up` → все healthy, бакеты созданы,
    `alembic upgrade head` (миграция 0001), `/ready`=200 (PG+Redis+MinIO), сквозной
    демо-пайплайн `_demo` (upload → MinIO → Celery → success + presigned URL),
    `just check` зелёный (mypy, vitest 7/7, pytest 3/3 включая integration на testcontainers),
    `down`. Это закрыло и отложенные пункты задачи 04.
  - **Локально порт 5432 занят другим проектом** → в gitignored `.env` (compose и apps/api)
    Postgres переназначен на 5433; закоммиченные дефолты остаются 5432.
  - **Не запускал** (тяжёлые образы): `up-ai` (Ollama/LiteLLM — конфиг провалидирован,
    recipe исправлен на подключение обоих compose-файлов) и `nuke` (деструктивный).
  - `apps/api/.env(.example)` выровнен под дефолты compose (Postgres `bt:bt`, MinIO `minio_admin`).

- **06 — Тестовая инфраструктура** (2026-06-03). Тесты на всех уровнях.
  Frontend (`apps/web`): Vitest + Testing Library + jsdom + MSW (`tests/mocks/`); примеры —
  Header, ErrorBoundary, MSW-запрос; coverage v8 (html + lcov). E2E — Playwright
  (chromium + webkit), `e2e/` + smoke (главная, тема, язык), `locale: ru-RU` для детерминизма.
  Backend (`apps/api`): pytest-маркеры (`integration`/`slow`, `--strict-markers`), factory-boy
  (`tests/factories/`), testcontainers-фикстуры (`tests/integration/conftest.py`: PG/Redis/MinIO),
  реальный integration-тест upload → PG → MinIO + presigned URL; pytest-mock.
  `docs/conventions/testing.md`; команды `just test` (unit+integration), `just e2e`, `just check`.
  - **Проверено вживую:** vitest web 3/3 и ui 7/7, Playwright 6/6 (chromium+webkit),
    pytest 5/5 (integration на testcontainers), `just check` зелёный, coverage (web ~51%, api ~79%).
  - **Решения:** в тестах i18n форсится `ru` (jsdom navigator=EN иначе грузит EN); тесты
    используют явные импорты из `vitest` (без globals) для чистоты eslint; e2e вынесен отдельно
    от `just test`/`check` (медленный, нужен браузер).
  - **CI не трогал** (задача просила добавить test-jobs) — по решению «пока без CI».
  - Установил Playwright-браузеры (chromium + webkit) и pytest-mock.

- **07 — Реестр инструментов + shared UI-kit + ToolLayout** (2026-06-03). Опорный паттерн:
  добавление инструмента = 1 манифест + 1 route-компонент (+ опц. бэкенд-сервис).
  `@browserytools/tools-registry` (чистый TS, без React): `ToolManifest`, реестр
  (`getAllTools`/`getToolBySlug`/`getToolsByCategory`/`getCategoriesWithCounts`), fuzzy-поиск
  `searchTools` на `fuse.js`, 5 манифестов-заглушек PDF (documents). `@browserytools/ui`
  (только HeroUI v3): `ToolLayout` (breadcrumbs → заголовок → контент(+сайдбар) → похожие),
  `ToolCard`, `FileDropzone` (drag-drop на headless `react-dropzone`, визуал HeroUI),
  `JobProgress`, `ResultPanel`, `ToolErrorBoundary`, `CommandPalette` (Cmd+K на Modal+SearchField+
  ListBox, без `cmdk`); хуки `useJob`/`useJobStatus`/`useFileUpload`/`useToolAnalytics` (stub под 08);
  `resolveIcon` (имя манифеста → lucide), `primitives`. Интеграция `apps/web`: главная и сайдбар
  читают реестр, динамический роут `/tools/$slug` (lazy + Suspense, иначе «Coming soon»),
  Cmd+K в `__root`, `tools` namespace (RU/EN). `docs/architecture/adding-a-new-tool.md`.
  - **Проверено вживую:** lint/typecheck/format:check зелёные; unit 33/33 (web 3, registry 11,
    ui 19); Playwright 12/12 (chromium+webkit): главная из реестра → поиск (RU) → `/tools/{slug}`
    с ToolLayout и «Coming soon» + похожие → Cmd+K → навигация; `npm run build -w apps/web` ОК
    (5 lazy-чанков инструментов).
  - **Зависимости (latest, headless — правило «только HeroUI» не нарушают):** `fuse.js` 7.4.1,
    `react-dropzone` 15.0.0. Точные пины.
  - **HeroUI v3 (выверено через MCP):** кликабельная карточка — `Link`/anchor со стилями
    `cardVariants().base()` (у `Card` нет `onPress`/`isPressable`); тело карточки — `Card.Content`
    (не `Body`); разделитель — `Separator` (не `Divider`); Modal — `Modal.Backdrop`(controlled)→
    `Container`→`Dialog`→`Heading`/`Body`, `CloseTrigger`; ProgressBar — компаунд `Track`+`Fill`,
    `value` несовместим с `undefined` при `exactOptionalPropertyTypes` (спредим условно).
  - **Решения:** UI-kit router-агностичен — ссылки принимают `linkComponent` (`ToolLinkProps`),
    `apps/web` даёт адаптер `AppLink` поверх TanStack `Link`. Витрину UI-kit (Storybook/demo-страницу)
    **не делали** — по согласованию с разработчиком (покрыто unit-тестами + e2e-демо). `packages/ui`
    переведён с happy-dom на jsdom (React-компоненты). Временный `lib/categories.ts` удалён.
  - **CI не трогал** — по стоящему решению «пока без CI».

- **08 — Аналитика использования + логирование ошибок** (2026-06-03). Self-hosted, без облачных
  SaaS: всё в PostgreSQL. Бэкенд (`apps/api`): модели `EventLog`/`ErrorLog` + закрытый
  `EventType` (StrEnum), миграция 0002 (event_logs со схемой под партиции — составной PK
  `(id, created_at)` + все индексы; error_logs с частичным индексом по unresolved). Эндпоинты
  `POST /api/v1/analytics/events` (батч ≤100, 202) и `/errors` (upsert по fingerprint, count++);
  admin-отчёты `/api/v1/admin/reports/*` (top-tools, unused-tools, DAU, tool-duration, top-errors,
  platform-distribution). SOLID: `AnalyticsService` зависит от `EventSink` (Protocol) —
  `PostgresEventSink` / `InMemorySink`; `ErrorLogService` + `compute_fingerprint`. Rate limiting
  `slowapi` (100/min events, 50/min errors → 429). `ErrorCaptureMiddleware` (5xx → error_logs,
  source=backend) и Celery `task_failure` (source=celery). Фронт: новый пакет
  `@browserytools/analytics-client` (батчинг, sendBeacon на скрытии вкладки, retry в localStorage,
  session_id в localStorage не cookie, глобальные error-handlers). Интеграция `apps/web`:
  `lib/analytics`, init в `main.tsx`, `AnalyticsProvider`; события `session_started`, `page_viewed`
  (подписка на роутер), `theme_changed`, `language_changed`, `search_performed`/`result_clicked`,
  `tool_opened` (на роуте). UI-kit: client-агностичный `AnalyticsContext`; `useJob` шлёт
  `tool_started/completed/failed` с duration_ms; `ToolErrorBoundary` → `trackError`.
  `docs/architecture/analytics.md`.
  - **Приватность (соблюдено):** трекаем размеры/типы/длительности/коды; имена/содержимое файлов,
    текст, PII — нет. Гарантия на двух уровнях: фронт шлёт только обезличенное, бэкенд валидирует
    `metadata` закрытой Pydantic-схемой (`extra="forbid"`) — есть unit-тест на отклонение PII.
  - **Проверено вживую:** ruff + `mypy --strict` (51 файл), фронт unit 42/42 (web 4, analytics 7,
    registry 11, ui 20), backend pytest 20/20 (integration на testcontainers: батч → event_logs,
    повтор ошибки → один ряд count=2, rate-limit → 429, top-tools report), e2e 12/12, build OK,
    `just check` зелёный. Миграция 0002 даёт корректный DDL (offline SQL проверен).
  - **Согласованные решения:** Grafana **не поднимали** и `infra/grafana/` + JSON-дашборды
    **не делали** (по просьбе разработчика — достаточно данных в БД + reports). Партиционирование
    отложено: схема готова, но таблица обычная (Celery beat для партиций — Phase 8). Rate-limit на
    in-memory счётчике (для prod-мультиворкера переключим на Redis — Phase 8). UI-kit остаётся
    client-агностичным (контекст), без зависимости на analytics-client. `slowapi==0.1.9` (точный
    пин, без `[redis]`-extra — конфликта с `redis` нет).
  - **CI не трогал** — по стоящему решению «пока без CI».

### Phase 2 — Документы

- **2.00 — PDF-инфраструктура (общий пайплайн)** (2026-06-03). Опорный паттерн Phase 2: следующий
  PDF-инструмент = манифест + сервис-наследник + endpoint + страница. **Рабочих инструментов пока
  нет** — только инфраструктура. Бэкенд (`apps/api`): `services/documents/` — `PdfToolService`
  (ABC, PEP 695 generics; общий пайплайн validate → download из MinIO → `_process` → upload →
  job_status, без бизнес-логики), `pdf_validation.validate_pdf_file` (magic/размер/страницы/
  encrypted; encrypted → пропуск счёта страниц), `pdf_utils`, `limits.PdfLimits`, типизированные
  `PdfError` (маппятся существующим DomainError-handler), `registry` (`PDF_SERVICES` +
  `register_pdf_service`/`resolve_pdf_service`, пуст). Celery `run_pdf_tool` (shared_task,
  time_limit=300, резолвит сервис по slug → `asyncio.run(execute)`), общий
  `routers/documents/_common.start_pdf_job`, `schemas/documents`. `JobStatus.options` (JSONB) +
  миграция 0003. Фронт: `@browserytools/ui` — `PdfToolTemplate<Options>` (FileDropzone → форма
  опций → прогресс → ResultPanel, всё через `useJob`, только HeroUI) и `PdfFilePreview` (thumbnail
  1-й страницы через `pdfjs-dist`, lazy, canvas). Демо `apps/web/src/tools/_pdf-tool-example.tsx`
  на dev-роуте `/dev/pdf-example` (НЕ в реестре). `infra/docker/api/Dockerfile` (poppler-utils,
  libreoffice, ghostscript, шрифты + uv sync). `docs/architecture/adding-a-pdf-tool.md`.
  - **Проверено вживую:** `just check` зелёный — ruff + `mypy --strict` (63 файла), backend pytest
    40/40 (20 новых PDF: validate на валидном/битом/encrypted/oversize/too-many-pages,
    PdfToolService-пайплайн success/failure/too-many-files на моках, registry + run_pdf_tool
    резолв; integration на testcontainers с колонкой options), фронт 43 (web 4, analytics 7,
    registry 11, ui 21), `npm run build -w apps/web` ОК (pdfjs-воркер и демо в отдельных
    lazy-чанках). Миграция 0003 даёт корректный DDL (offline SQL).
  - **Согласованные решения:** endpoint остаётся `POST /api/v1/tools/{slug}` (как уже шлёт
    `useJob`/`uploadFiles`) — префикс `documents/*` из ТЗ не вводили, useJob/uploadFiles не трогали.
    Опции job — в новой колонке `JobStatus.options` (JSONB) + миграция 0003. Весь PDF-стек поставлен
    сразу (часть — задел под след. задачи). Dockerfile написан, но `docker build` **не запускали**
    (тяжёлый ~1.5GB из-за LibreOffice — проверить вручную: `docker build -f infra/docker/api/Dockerfile apps/api`).
  - **Версии (latest, точные пины):** `pypdf==6.12.2`, `pikepdf==10.7.2`, `reportlab==4.5.1`,
    `pdf2image==1.17.0`; `pdfjs-dist==6.0.227`. **PyMuPDF/fitz не используется (AGPL).**
  - **Решения по коду:** `PdfToolService` на PEP 695 type params (`class X[I, O](ABC)`) — ruff UP046;
    в реестре тип `PdfToolService[Any, Any]` (вариантность инструментов не важна); `?url`-импорт
    pdfjs-воркера через `packages/ui/src/modules.d.ts`.
  - **CI не трогал** — по стоящему решению «пока без CI».

- **2.01 — Базовые операции PDF (merge + split + rotate)** (2026-06-03). Три рабочих инструмента
  на общем `PdfToolService` (Phase 2.00). Бэк: `services/documents/pdf_merge.py` (склейка через
  `PdfWriter.append`, опция keep_bookmarks, ≥2 файлов), `pdf_split.py` (режимы every_page/by_ranges/
  every_n_pages/odd_even → ZIP через `zipfile`; `result_content_type=application/zip`), `pdf_rotate.py`
  (90/180/270 на все/выбранные страницы). Парсер диапазонов `parse_page_ranges("1-3,5,7-10")` в
  `pdf_utils`. Опции — Pydantic в `schemas/documents` (`PdfMergeOptions`/`PdfSplitOptions` с
  `model_validator`/`PdfRotateOptions`, `SplitMode`/`RotateAngle` как StrEnum/IntEnum). Сервисы
  регистрируются в `PDF_SERVICES` через `services/documents/_register.py` (импортируется пакетом —
  работает и в API, и в воркере). Роутеры — фабрика `make_pdf_router(slug, service_cls, options_model)`
  в `_common.py` (DRY: каждый инструмент = одна строка; невалидные опции → 422 `INVALID_OPTIONS`),
  все три подключены в main.py. Фронт: UI-kit `PdfPageGrid`+`PdfPageThumbnail` (pdfjs, selectable,
  виртуализация >100 страниц через `@tanstack/react-virtual`), общий рендер-хелпер `lib/pdfRender`.
  `PdfToolTemplate` стал layout-free (ToolLayout даёт роут `/tools/$slug`) + слот `renderUploaded`.
  Страницы `apps/web/src/tools/pdf-{merge,split,rotate}.tsx`: merge — переупорядочивание файлов
  (нативные стрелки, без DnD-либ), split — HeroUI Tabs + Input/NumberField, rotate — RadioGroup +
  Switch + PdfPageGrid c CSS-превью поворота. Локализация RU/EN (`pdf.*`).
  - **Проверено:** `just check` зелёный — ruff + `mypy --strict` (67 файлов), backend pytest 74/74
    (новые: unit на ranges-parser/merge/split/rotate + integration на testcontainers — happy-path,
    содержимое, ZIP, negatives encrypted/corrupted/too-many-files/out-of-range/422), фронт 45
    (ui 23), e2e 14/14 (chromium+webkit, +smoke pdf-merge с загрузкой 2 файлов), `build` ОК
    (каждый инструмент — свой lazy-чанк, pdfjs-воркер отдельно).
  - **Согласованные/код-решения:** манифесты merge/split/rotate уже были (задача 07), сняли только
    статус заглушки реальной реализацией; merge-reorder через нативные стрелки (без `@dnd-kit`);
    `FileDropzone.toAccept` теперь строит MIME-ключи (убрал console-warn про `*/*`). Зависимости
    (точные пины): `@tanstack/react-virtual==3.14.2`. PyMuPDF не используется (AGPL).
  - **CI не трогал** — по стоящему решению «пока без CI».

- **2.02 — Сжатие PDF** (2026-06-03). Инструмент `pdf-compress` на `PdfToolService`. Сервис
  `services/documents/pdf_compress.py`: уровни low/medium/high через pikepdf (структура +
  пережатие встроенных изображений в JPEG по качеству уровня, опц. remove_metadata через docinfo/
  XMP, опц. optimize_images), extreme и grayscale — через ghostscript subprocess (async
  `create_subprocess_exec`, таймаут 60с, stderr в error_logs). **Graceful fallback:** если `gs`
  нет в PATH (как на dev-Mac) — extreme/grayscale делают pikepdf, не падают; полноценный gs — в
  Docker-образе. Guard «не делаем хуже»: если результат ≥ исходника — возвращаем исходник
  (`already_compressed=True`). Опции/результат — `PdfCompressOptions`/`PdfCompressResult`
  (`CompressionLevel` StrEnum). Роутер — через `make_pdf_router` (DRY), зарегистрирован в `_register`.
  - **Инфра для метрик результата:** добавлена колонка `JobStatus.result_meta` (JSONB) + миграция
    0004; `PdfToolService._process` теперь может вернуть `(bytes, meta)` (Pydantic-модель/dict),
    meta пишется в job и отдаётся в `JobStatusResponse.result_meta`. Фронт: `useJob.result.meta`,
    `ResultPanel` получил опциональный слот `metrics`, `PdfToolTemplate` — проп `renderResultMetrics`.
  - **Фронт:** `apps/web/src/tools/pdf-compress.tsx` — RadioGroup уровней + Checkbox-опции; в
    результате — «Сжато на X%», «было → стало», ProgressBar; для уже сжатого — текст «Файл уже сжат».
    Локализация RU/EN (`pdf.compress.*`). Аналитика трекает через `useJob` (tool\_\*), без имён файлов.
  - **Проверено:** `just check` зелёный — ruff + `mypy --strict` (68 файлов), backend pytest 83/83
    (новые: unit на ratio/already-compressed/remove_metadata/grayscale-fallback + integration на
    testcontainers: shrink image-PDF, already-compressed, extreme(fallback), encrypted→fail, 422),
    фронт 45, build ОК. Миграция 0004 — корректный DDL.
  - **Согласованные решения:** ghostscript — graceful fallback на pikepdf (gs нет локально на Mac,
    есть в Docker); метрики результата — через новую колонку `result_meta` (JSONB) + миграция 0004.
  - **CI не трогал** — по стоящему решению «пока без CI».

- **2.03 — Конвертация PDF ↔ JPG** (2026-06-03). Два инструмента: `pdf-to-jpg` и `jpg-to-pdf`.
  `services/documents/pdf_to_jpg.py`: растеризация через `pdf2image` (poppler) в потоке
  (`asyncio.to_thread`), режимы each_page → ZIP и single_long → одно вертикально-склеенное JPG,
  опции dpi (72–600)/quality (10–100)/page_range; **poppler-отсутствие → понятная
  PdfProcessingError** (есть в Docker, нет на dev-Mac). `services/documents/jpg_to_pdf.py`:
  Pillow + reportlab, поддержка JPEG/PNG/WEBP/HEIC(+pillow-heif)/BMP/TIFF, RGBA → композит на
  белом фоне (не отбрасываем альфу), размеры A4/Letter/A3/fit + ориентация/поля/подгонка;
  **переопределяет `_validate`** (вход — картинки, не PDF). Result-схемы Pydantic.
  - **Инфра:** `make_pdf_router`/`start_pdf_job` получили параметр `accept_types` (PDF по
    умолчанию; jpg-to-pdf принимает image-MIME — `ALLOWED_IMAGE_TYPES`). Оба сервиса
    зарегистрированы в `_register`. Манифест `jpg-to-pdf` добавлен в реестр (иконка `Images`,
    добавлена в `packages/ui/src/lib/icons.ts`); `pdf-to-jpg` уже был.
  - **Фронт:** `pdf-to-jpg.tsx` (RadioGroup режима + Slider DPI/quality + превью грид),
    `jpg-to-pdf.tsx` (image-dropzone до 50 файлов, переупорядочивание стрелками, Select размера +
    RadioGroup ориентации + Slider полей + Switch подгонки). Локализация RU/EN (`pdf.toJpg.*`,
    `pdf.fromJpg.*`).
  - **Проверено:** `just check` зелёный — ruff + `mypy --strict` (70 файлов), backend pytest
    100 passed + 3 skipped (PDF→JPG integration скипаются без poppler; unit: форматы/HEIC/RGBA/
    A4/page_range/poppler-guard/ZIP/single-long), фронт 45, e2e 14/14 (+smoke jpg-to-pdf), build ОК.
  - **Согласованные решения:** poppler — понятная ошибка при отсутствии (без pure-python fallback,
    т.к. poppler — единственный permissive-растеризатор); image-вход — оверрайд `_validate` +
    `accept_types` (база остаётся общей, без отдельного класса). Зависимость: `pillow-heif==1.3.0`.
    Реестровые тесты переведены на динамический подсчёт (не ломаются при добавлении инструментов).
  - **CI не трогал** — по стоящему решению «пока без CI».

### Drop-in каталог (наполнение)

- **Каталог: Tier 1 + Tier 2 + API-сервисы** (2026-06-07). Установлены 6 drop-in инструментов
  через `just tool-install` + `just apply`:
  - **Embedded (4 карточки в портале):** `stirling-pdf` (Stirling-PDF `:latest-fat`, **40 subTools**
    с тегами — страницы/конвертация/безопасность/OCR), `cyberchef` (utilities), `excalidraw`,
    `drawio`. Все `openMode: iframe` — открываются внутри хаба (деталка → «Открыть» → iframe +
    «Во весь экран»), возврат кнопкой «Назад».
  - **API-only (без subdomain → НЕ в реестре портала):** `gotenberg` (HTML/Office→PDF),
    `rembg` (удаление фона). Доступны бэкенду по сети `akron-tools-edge`.
  - **Доработки:** `SubTool.tags` (тип + generate.py + search-индекс + API-схема) — поиск находит
    операции по тегам (`watermark`→«Водяной знак»). Генератор: проброс `platform`/`command`
    (rembg amd64-only → QEMU; server-mode). Иконки `ChefHat/PenTool/Network/FileSpreadsheet`.
  - **Проверено вживую (Docker):** 4 UI-тула роутятся через Traefik (HTTP 200 на
    `tools-{pdf,chef,board,draw}.localhost`), gotenberg `/health` + rembg `/api` = 200 на edge-сети
    и **не** опубликованы наружу; `/api/v1/registry` отдаёт 4 карточки; поиск по subTool-тегам
    работает. typecheck/lint/test (фронт 49, registry 12) + mypy (53) + pytest 26 — зелёные.
  - **Решения:** `subdomain` короткий (`pdf`/`chef`/…), хост = `<EMBEDDED_PREFIX>+subdomain` =
    `tools-pdf.localhost` (как в ТЗ). `openMode: iframe` вместо `navigate` из ТЗ — по более
    раннему согласованию (нужен возврат в хаб). **Stirling v2** включает login-стену даже при
    `DOCKER_ENABLE_SECURITY=false` → добавлен `SECURITY_ENABLELOGIN=false`. rembg-тег `-cpu`
    больше не публикуется → `2.0.76` + `platform: linux/amd64`. miniPaint и Collabora —
    отложены (Collabora требует WOPI-хост).
  - **Известное:** инфра (`bt-postgres/redis/minio`) поднята старым `just up` под проектом
    `browserytools-dev`, а tools — под `akron-tools` (корневой compose их `include`'ит). При
    одновременном `up` обоих — конфликт имён контейнеров; для drop-in поднимаем tools+edge
    отдельно. Унификация compose-проектов — отдельная мелкая задача.

<!-- КОНЕЦ АВТО-ОБНОВЛЯЕМОЙ ЧАСТИ -->

## Решения, которые откладываются

- **Аутентификация** — пока заглушка `get_current_user()` возвращает тестового юзера. Подключим OIDC + корпоративный Keycloak позже, когда определимся с инфрой ИБ. Все эндпоинты уже зависят от заглушки, замена будет точечной.
- **AI-фичи** — отдельная Phase 7, после того как базовый функционал устаканится.
- **Production деплой** — Phase 8+, после согласования с IT-отделом.
