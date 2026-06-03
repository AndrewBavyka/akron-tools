# Тестирование

Тесты — не догма покрытия. Цель: `just check` зелёный, регрессии ловятся, шаблоны единые.

## Уровни и когда что

- **Unit** — логика в изоляции, зависимости замоканы. Сервисы, утилиты, отдельные компоненты. Быстрые, без сети и БД.
- **Integration** — несколько слоёв вместе с реальными зависимостями. Фронт: компонент + API через MSW. Бэк: эндпоинт + реальные PG/Redis/MinIO через testcontainers.
- **E2E (Playwright)** — сквозные пользовательские сценарии в браузере (chromium + webkit). Только то, что нельзя проверить дешевле.

**Правило одного уровня:** не дублируй одно и то же на unit и E2E. Если поведение проверяется integration-тестом с MSW — не пиши на него ещё и E2E.

## Запуск

```bash
just test     # frontend unit/integration (vitest) + backend unit/integration (pytest)
just e2e      # Playwright (нужны браузеры: npx playwright install chromium webkit)
just check    # lint + typecheck + test (CI-эквивалент; e2e отдельно)
```

Backend integration-тесты (`-m integration`) требуют Docker; без него — пропускаются (skipif).

## Frontend

- Рендер — `@testing-library/react` (`render`, `screen`, `userEvent`). Никакого enzyme.
- Запросы к API мокаем через **MSW** (`apps/web/tests/mocks/`): обработчики в `handlers.ts`, сервер в `server.ts`. Неожиданный запрос — ошибка теста.
- Язык в тестах фиксируется (`tests/setup.ts` форсит `ru`), иначе jsdom-navigator грузит EN.
- Ищем элементы по ролям/тексту (`getByRole`, `findByText`), не по классам. Асинхронность — `findBy*` / `waitFor`, без `sleep`.

## Backend

- Unit: подменяем зависимости (`pytest-mock`/`AsyncMock` + Protocol `FileStorage`, `InMemoryStorage`). Бизнес-логику тестируем через публичный API сервиса.
- Integration: `tests/integration/conftest.py` поднимает PG/Redis/MinIO в **testcontainers** (session-scope), подменяет зависимости (`get_db`/`get_storage`/`get_settings`) на контейнерные, отдаёт `httpx.AsyncClient`. Помечай `@pytest.mark.integration`.
- Фабрики данных — `tests/factories/` (factory-boy + faker).
- Добавить новую testcontainers-фикстуру: подними контейнер в `integration/conftest.py`, прокинь его URL в `Settings`, переопредели нужную зависимость через `app.dependency_overrides`.

## Что НЕ тестируем

- Сторонние библиотеки (FastAPI, SQLAlchemy, HeroUI) — доверяем им.
- Тривиальные геттеры/сеттеры и конфиги.
- Детали реализации — только наблюдаемое поведение через публичный интерфейс.

## Анти-паттерны

- ❌ Тестировать реализацию вместо поведения (ломается при рефакторе без смены поведения).
- ❌ `sleep()` в тестах — только авто-ожидания (`waitFor`, `expect.poll`, Playwright auto-wait).
- ❌ Моками добиваться 100% — реальный integration-тест часто полезнее.
- ❌ Дублировать unit и E2E для одного сценария.
- ❌ Игнорировать flaky-тесты — чинить или удалять.

## Покрытие

Цель ~70%+ на новый код, но **не блокирует** PR (warning, не error). Отчёты: vitest `--coverage` (html + lcov), pytest `--cov`.
