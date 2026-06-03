# Задача 01: Монорепо, npm workspaces, линтеры, форматтеры, git hooks

## Цель

Создать скелет монорепо со всей tooling-инфраструктурой: workspaces, линтеры, форматтеры, pre-commit хуки, commit-конвенции, базовый CI. После этой задачи проект должен быть готов к наполнению содержимым.

## Что должно появиться

```
.
├── apps/
│   ├── web/             package.json + README.md (пустой проект)
│   ├── desktop/         package.json + README.md (пустой проект)
│   └── api/             pyproject.toml + README.md (пустой проект)
├── packages/
│   ├── ui/              package.json + README.md
│   ├── api-client/      package.json + README.md
│   ├── tools-registry/  package.json + README.md
│   ├── prompts/         README.md (вне TS-сборки, просто .md/.j2 файлы)
│   └── analytics-client/ package.json + README.md
├── infra/
│   ├── docker/          (пустые папки пока)
│   └── compose/
├── docs/
│   ├── architecture/    README.md
│   └── conventions/
│       ├── code-style.md
│       ├── commits.md
│       └── git-workflow.md
├── .github/
│   └── workflows/
│       └── ci.yml       (lint + typecheck job-ы)
├── .husky/              (pre-commit, commit-msg хуки)
├── .vscode/
│   ├── settings.json    (форматирование при сохранении, рекомендованные настройки)
│   └── extensions.json  (рекомендованные расширения)
├── package.json         (корневой, npm workspaces)
├── package-lock.json    (создаётся при npm install)
├── tsconfig.base.json   (наследуют все TS-пакеты)
├── .editorconfig
├── .gitignore
├── .gitattributes       (line endings нормализация)
├── .nvmrc               (v22)
├── .npmrc               (save-exact=true, engine-strict=true)
├── .prettierrc          (или prettier.config.mjs)
├── .prettierignore
├── eslint.config.mjs    (flat config)
├── .lintstagedrc.json
├── commitlint.config.mjs
├── .pre-commit-config.yaml  (для Python части)
├── README.md
├── CLAUDE.md            (уже есть)
└── PROGRESS.md          (уже есть)
```

## Технические требования

### Корневой package.json
```json
{
  "name": "browserytools-holding",
  "private": true,
  "type": "module",
  "engines": {
    "node": ">=22.0.0",
    "npm": ">=10.0.0"
  },
  "workspaces": [
    "apps/*",
    "packages/*"
  ],
  "scripts": {
    "dev": "echo 'Запусти конкретный воркспейс: npm run dev -w apps/web'",
    "build": "npm run build --workspaces --if-present",
    "lint": "npm run lint --workspaces --if-present && npm run lint:root",
    "lint:root": "eslint .",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "test": "npm run test --workspaces --if-present",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "prepare": "husky"
  }
}
```

### Базовые dev-зависимости в корне
Все с **точными** версиями (никаких `^`):

- `typescript` — последняя стабильная 5.x
- `eslint` 9.x + `typescript-eslint` 8.x + `eslint-plugin-react` + `eslint-plugin-react-hooks` + `eslint-plugin-jsx-a11y` + `eslint-config-prettier`
- `prettier` 3.x + `prettier-plugin-tailwindcss`
- `husky` 9.x
- `lint-staged` 15.x
- `@commitlint/cli` + `@commitlint/config-conventional`

Перед началом проверь актуальные стабильные версии и зафиксируй точно.

### Python tooling (для apps/api)
В `apps/api/pyproject.toml` (через uv или Poetry — **используй uv**, он быстрее):

- `ruff` (lint + format в одном)
- `mypy` strict
- `bandit` (security)
- Зависимости приложения пока пустые — наполним в задаче бэка

`.pre-commit-config.yaml` в корне с:
- pre-commit-hooks (trailing-whitespace, end-of-file-fixer, check-yaml, check-merge-conflict, mixed-line-ending)
- ruff (через ruff-pre-commit)
- mypy

### ESLint flat config (eslint.config.mjs)
- TypeScript + React rules
- jsx-a11y для accessibility
- Конфиг для tests (jest globals для frontend test файлов)
- Игнор сборок, dist, node_modules

### Husky хуки
- `pre-commit`: запускает `lint-staged`
- `commit-msg`: запускает `commitlint`

### lint-staged
```json
{
  "*.{ts,tsx,js,jsx}": ["eslint --fix", "prettier --write"],
  "*.{json,md,yml,yaml}": ["prettier --write"],
  "*.py": ["ruff check --fix", "ruff format"]
}
```

### commitlint
Conventional commits. Разрешённые типы: `feat`, `fix`, `chore`, `docs`, `refactor`, `test`, `perf`, `ci`, `build`, `style`, `revert`.

### CI (.github/workflows/ci.yml)
Один workflow, который на pull_request и push в main гоняет:
- `npm ci`
- `npm run lint`
- `npm run typecheck`
- (Python часть — пока пропустить, добавим в задаче бэка)

Кеш npm + node_modules для скорости.

### VS Code settings.json
- formatOnSave: true
- defaultFormatter: esbenp.prettier-vscode
- eslint.experimental.useFlatConfig: true
- python.formatting.provider: ruff (через charliermarsh.ruff)
- typescript.tsdk: node_modules/typescript/lib

### tsconfig.base.json
Strict-настройки:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "verbatimModuleSyntax": true
  }
}
```

Каждый TS-пакет наследует через `"extends": "../../tsconfig.base.json"`.

### .editorconfig
```ini
root = true
[*]
indent_style = space
indent_size = 2
end_of_line = lf
charset = utf-8
trim_trailing_whitespace = true
insert_final_newline = true

[*.py]
indent_size = 4

[*.md]
trim_trailing_whitespace = false
```

### .gitignore
Покрывает: node_modules, dist, build, .next, .turbo, target (Tauri), .venv, __pycache__, .pytest_cache, .mypy_cache, .ruff_cache, .DS_Store, *.log, .env, .env.local, .env.*.local

### .gitattributes
```
* text=auto eol=lf
*.{cmd,bat,ps1} text eol=crlf
*.{png,jpg,jpeg,gif,ico,icns,pdf} binary
```

## Документация в docs/conventions/

Создай **с реальным содержимым**:

- `code-style.md` — кратко описывает принципы (SOLID, KISS, DRY), кейс-стайл, naming, как структурировать модули
- `commits.md` — формат conventional commits с примерами на русском
- `git-workflow.md` — feature-branch, PR-template, что в main, как ребейсить

## README.md проекта

Должен содержать:
- Краткое описание проекта
- Требования: Node 22+, Python 3.12+, Docker
- Quickstart (пока упрощённый, без compose — это будет в другой задаче):
  ```bash
  git clone ...
  npm install
  ```
- Команды: lint, typecheck, test, format
- Ссылка на CLAUDE.md для агента
- Структура папок (краткая)

## Definition of Done

- [ ] `npm install` проходит чисто, без warnings
- [ ] `npm run lint` зелёный (на пустых проектах естественно)
- [ ] `npm run typecheck` зелёный
- [ ] `npm run format:check` зелёный
- [ ] Husky хуки установлены, `git commit` без conventional-формата отвергается
- [ ] `git commit -m "test: trying invalid types"` срабатывает корректно (тип `test` разрешён → пройдёт; попробуй `xxx: bad` → отвергнет)
- [ ] pre-commit на изменённом .ts файле автоформатит его
- [ ] Pre-commit на .py файле (создай тестовый) запускает ruff
- [ ] CI на GitHub зелёный (можно эмулировать через `act`, не обязательно реальный пуш)
- [ ] В VS Code открытие любого .ts файла автоформатит при сохранении
- [ ] Все папки воркспейсов существуют с README.md и валидным package.json/pyproject.toml
- [ ] Файл `.nvmrc` существует с актуальной версией Node 22 LTS
- [ ] `docs/conventions/` содержит реальные конвенции, не заглушки
- [ ] Обновлён CLAUDE.md в разделе "Что готово"
- [ ] Отмечена `[x]` задача в PROGRESS.md с датой

## Анти-паттерны (НЕ делать)

- ❌ Не используй `^` или `~` в версиях
- ❌ Не добавляй фактическое содержимое apps/web, apps/desktop, apps/api — это отдельные задачи
- ❌ Не настраивай Docker / Compose — это отдельная задача
- ❌ Не подключай pnpm даже "для совместимости" — у нас npm
- ❌ Не используй yarn classic
- ❌ Не подключай Turborepo / Nx без согласования — пока хватает npm workspaces

## Когда задача готова

1. Покажи разработчику дерево файлов: `tree -L 3 -I 'node_modules|target|dist'`
2. Покажи вывод `npm run lint && npm run typecheck && npm run format:check`
3. Покажи демо husky: попытайся закоммитить с плохим сообщением, покажи что блокируется
4. Обнови CLAUDE.md и PROGRESS.md
5. **Стоп** — жди review
