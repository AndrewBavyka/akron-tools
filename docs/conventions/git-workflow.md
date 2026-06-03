# Git workflow

## Ветки

- `main` — всегда зелёная и собираемая. Прямые пуши не делаем.
- Работа — в feature-ветках от `main`:
  - `feat/<кратко>` — новая функциональность
  - `fix/<кратко>` — исправление
  - `chore/<кратко>`, `docs/<кратко>`, `refactor/<кратко>` — остальное
- Одна задача из `tasks/` = одна ветка = один PR (см. правила в `START_HERE.md`).

## Что в main

В `main` попадает только то, что прошло review и зелёный CI. Незавершённую работу
в `main` не коммитим — она живёт в feature-ветке.

## Цикл

```bash
git switch -c feat/pdf-merge main
# ... работа, коммиты в conventional-формате ...
git fetch origin
git rebase origin/main      # держим ветку поверх свежего main
git push -u origin feat/pdf-merge
# открываем PR, проходим review, мёржим
```

Предпочитаем rebase, а не merge-коммиты, чтобы история была линейной. Если ветку
уже смотрят коллеги — согласуй force-push.

## Pull Request

Минимум в описании PR:

- **Что**: что меняем и зачем (ссылка на задачу из `tasks/`).
- **Как проверить**: команды/шаги для ревьюера.
- **DoD**: отметка, что Definition of Done из файла задачи выполнен.
- **Риски**: на что обратить внимание.

PR проходит CI ([.github/workflows/ci.yml](../../.github/workflows/ci.yml)):
`lint` + `typecheck`. Красный CI не мёржим.

## Git-хуки: husky и pre-commit

В репозитории **два** механизма, и они не конфликтуют:

1. **husky** ([.husky/](../../.husky/)) — управляет git-хуками. Активный путь:
   - `pre-commit` → `lint-staged`: на staged-файлах гоняет ESLint + Prettier
     (TS/JS), Prettier (JSON/MD/YAML) и Ruff (Python, через `uv run`).
   - `commit-msg` → `commitlint`: проверяет формат сообщения.
     Ставится автоматически при `npm install` (скрипт `prepare`).

2. **pre-commit (Python-фреймворк)** ([.pre-commit-config.yaml](../../.pre-commit-config.yaml)) —
   **не** вшит в git-хуки (чтобы не дублировать запуск ruff). Это отдельный конфиг
   для ручного прогона и CI:

   ```bash
   uv tool install pre-commit   # один раз
   pre-commit run --all-files   # прогнать все хуки вручную
   ```

   Содержит общие проверки (trailing-whitespace, end-of-file, check-yaml,
   merge-conflict, line-endings), ruff и mypy для `apps/api`.

Итого: при `git commit` срабатывает husky. `pre-commit run` — это опциональный
инструмент Python-разработчика и шаг CI бэкенда (добавится в задаче 04).
