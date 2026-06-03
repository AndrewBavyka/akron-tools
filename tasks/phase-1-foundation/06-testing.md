# Задача 06: Тестовая инфраструктура

## Цель

Настроить тестирование на всех уровнях: unit, integration, E2E. После этой задачи `just test` запускает все тесты, в CI они стабильно проходят, есть шаблоны для каждого типа тестов.

## Контекст

- Frontend, Backend, инфраструктура уже работают
- Тесты у нас не догма — `just check` должен проходить, но не превращаем в религию покрытия

## Что должно появиться

```
apps/web/
├── vitest.config.ts                 (или встроено в vite.config.ts)
├── tests/
│   └── setup.ts                     (jsdom mocks, MSW init)
├── src/
│   └── **/__tests__/*.test.tsx     (unit/integration рядом с кодом)
└── e2e/
    ├── playwright.config.ts
    ├── fixtures/
    └── tests/
        ├── smoke.spec.ts            (главная открывается, темы, языки)
        └── README.md                (как добавлять E2E)

apps/api/
├── tests/
│   ├── conftest.py                  (фикстуры)
│   ├── factories/                   (factory-boy)
│   │   ├── __init__.py
│   │   └── user.py
│   ├── unit/
│   │   └── test__demo.py
│   └── integration/
│       ├── conftest.py              (testcontainers фикстуры)
│       └── test__demo_endpoint.py
└── pytest.ini                       (или в pyproject.toml)

packages/ui/
└── src/
    └── **/__tests__/*.test.tsx

docs/
└── conventions/
    └── testing.md                   (паттерны тестирования)

.github/workflows/
└── ci.yml                           (обновлён: добавлены test jobs)
```

## Технические требования

### Frontend (Vitest + Testing Library)

**vitest.config.ts** в каждом workspace где есть тесты:
```typescript
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      exclude: ["**/*.config.*", "**/*.d.ts", "**/index.ts"],
    },
  },
  resolve: {
    alias: { "@": "/src" },
  },
});
```

**setup.ts:**
- jsdom polyfills (matchMedia, IntersectionObserver, ResizeObserver)
- @testing-library/jest-dom matchers
- MSW server start/stop hooks
- i18next в режиме "ключи как тексты" чтобы не зависеть от переводов

**Зависимости:**
- `vitest`, `@vitest/coverage-v8`
- `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`
- `jsdom`
- `msw` (Mock Service Worker)

### MSW для моков API

Создай `apps/web/tests/mocks/`:
- `handlers.ts` — список обработчиков
- `server.ts` — MSW server для node-окружения (тесты)
- `browser.ts` — service worker для dev (опционально)

Примеры handlers для эндпоинтов `/api/v1/tools/_demo`, `/api/v1/jobs/{id}`, `/auth/me`.

### Шаблоны тестов (фронт)

**Unit-тест компонента** — `src/components/Header/__tests__/Header.test.tsx`:
```typescript
import { render, screen } from "@testing-library/react";
import { Header } from "../Header";

describe("Header", () => {
  it("renders app name", () => {
    render(<Header />);
    expect(screen.getByText("BrowseryTools")).toBeInTheDocument();
  });
  // theme toggle, language switch
});
```

**Integration-тест с MSW** — взаимодействие с API:
```typescript
it("loads tools list from API", async () => {
  // MSW мокает /api/v1/tools
  render(<ToolsList />);
  expect(await screen.findByText("PDF Merge")).toBeInTheDocument();
});
```

### E2E (Playwright)

**playwright.config.ts** в `apps/web/`:
```typescript
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e/tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "html",
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    // Webkit для Mac-сценариев
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: process.env.CI ? undefined : {
    command: "npm run dev -w apps/web",
    url: "http://localhost:5173",
    reuseExistingServer: true,
    timeout: 60000,
  },
});
```

**Smoke-тест (`e2e/tests/smoke.spec.ts`):**
- Главная открывается
- Переключение темы (dark/light) видно визуально
- Переключение языка меняет тексты
- Сетка категорий отрисована
- ErrorBoundary ловит брошенную ошибку (через test-route с тестовым компонентом)

### Backend (pytest)

**pytest конфигурация** в `pyproject.toml`:
```toml
[tool.pytest.ini_options]
asyncio_mode = "auto"
testpaths = ["tests"]
addopts = "-ra --strict-markers --strict-config"
markers = [
    "integration: integration tests (require docker)",
    "slow: slow tests",
]
```

**conftest.py** глобальный — общие фикстуры:
- `event_loop` для async
- `settings` с тестовыми значениями
- `app` (FastAPI test app)
- `client` (httpx AsyncClient)

**tests/integration/conftest.py** — testcontainers:
```python
import pytest
from testcontainers.postgres import PostgresContainer
from testcontainers.redis import RedisContainer
from testcontainers.minio import MinioContainer

@pytest.fixture(scope="session")
def postgres_container():
    with PostgresContainer("postgres:17-alpine") as pg:
        yield pg

@pytest.fixture(scope="session")
def redis_container():
    with RedisContainer("redis:7-alpine") as r:
        yield r

@pytest.fixture(scope="session")
def minio_container():
    with MinioContainer("minio/minio:latest") as m:
        yield m

# Применить миграции один раз на сессию
@pytest.fixture(scope="session", autouse=True)
def migrate_db(postgres_container):
    # alembic upgrade head с DATABASE_URL = postgres_container.get_connection_url()
    ...
```

**Factory-boy примеры в `tests/factories/`:**
```python
class UserFactory(factory.Factory):
    class Meta:
        model = User
    id = factory.LazyFunction(uuid.uuid4)
    email = factory.Faker("email")
    name = factory.Faker("name")
    department = factory.Iterator(["IT", "HR", "Finance"])
```

**Зависимости pytest:**
- `pytest`, `pytest-asyncio`, `pytest-cov`
- `pytest-mock`
- `httpx` (для AsyncClient)
- `testcontainers[postgres,redis,minio]`
- `factory-boy`, `faker`

### Шаблоны тестов (бэк)

**Unit (`tests/unit/test__demo.py`):**
```python
async def test_demo_service_creates_job(mocker):
    storage = mocker.AsyncMock(spec=FileStorage)
    db = mocker.AsyncMock()
    service = DemoService(storage, db)
    
    job = await service.start(file=...)
    
    assert job.status == JobStatus.PENDING
    storage.put.assert_called_once()
```

**Integration (`tests/integration/test__demo_endpoint.py`):**
```python
@pytest.mark.integration
async def test_demo_upload_flow(client: AsyncClient):
    # Загружаем файл
    response = await client.post(
        "/api/v1/tools/_demo",
        files={"file": ("test.txt", b"hello")},
    )
    assert response.status_code == 200
    job_id = response.json()["job_id"]
    
    # Ждём Celery (в тестах task_always_eager=True)
    response = await client.get(f"/api/v1/jobs/{job_id}")
    assert response.json()["status"] == "success"
```

### Покрытие
- Цель: 70%+ на новый код, но **не блокирует PR**
- Coverage report публикуется как artifact в CI
- Низкое покрытие — warning, не error

### Документация (docs/conventions/testing.md)

Опиши:
- Когда нужен unit, когда integration, когда E2E
- Правило "тестов на одном уровне": не тестируй UI через E2E если можно через integration test с MSW
- Как мокать (MSW для фронта, AsyncMock + protocol для бэка)
- Как добавлять testcontainers фикстуры
- Что **не** тестируем (third-party библиотеки, тривиальные геттеры)
- Anti-pattern: тестировать имплементацию вместо поведения

### CI (.github/workflows/ci.yml) — обновление

Добавь jobs:

```yaml
jobs:
  lint-and-typecheck:
    # уже есть из задачи 01
    
  test-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run test -- --run
      
  test-backend-unit:
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: apps/api
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: pip install uv
      - run: uv sync
      - run: uv run pytest tests/unit
      
  test-backend-integration:
    runs-on: ubuntu-latest
    # с testcontainers — docker.io включён в ubuntu-latest
    steps:
      # ... как unit, но pytest tests/integration -m integration
      
  e2e:
    runs-on: ubuntu-latest
    needs: [lint-and-typecheck]
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npx playwright install --with-deps chromium webkit
      - run: npm run build -w apps/web
      - run: npm run preview -w apps/web &
      - run: PLAYWRIGHT_BASE_URL=http://localhost:4173 npm run e2e -w apps/web
```

## Definition of Done

- [ ] `just test` запускает все тесты (frontend unit, backend unit, backend integration, E2E)
- [ ] Все примеры тестов проходят
- [ ] MSW корректно мокает API в unit/integration тестах фронта
- [ ] testcontainers поднимают PG/Redis/MinIO в integration-тестах бэка
- [ ] Playwright smoke-тест проходит локально (`npm run e2e -w apps/web`)
- [ ] Playwright прогоняется и в Chromium, и в WebKit
- [ ] Coverage отчёты создаются (html + lcov)
- [ ] CI прогоняет все типы тестов на pull request
- [ ] docs/conventions/testing.md содержит реальные паттерны с примерами кода
- [ ] В CLAUDE.md обновлён раздел "Что готово"
- [ ] PROGRESS.md обновлён

## Анти-паттерны

- ❌ Не тестируй детали реализации — тестируй поведение через публичный API
- ❌ Не используй `enzyme` — устарел, только Testing Library
- ❌ Не моками покрывай 100% — integration-тест с реальной БД часто полезнее
- ❌ Не дублируй unit и E2E для одного и того же — выбери уровень
- ❌ Не используй `sleep()` в тестах — `waitFor` / `expect.poll()`
- ❌ Не запускай Playwright headed в CI — только headless
- ❌ Не игнорируй flaky тесты — фикси или удаляй

## Когда задача готова

1. `just test` — всё зелёное
2. Покажи coverage report (даже если местами низкий)
3. Покажи CI job zelene на PR (если создан тестовый PR)
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
