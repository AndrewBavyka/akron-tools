# gotenberg (конвертация в PDF)

**Upstream:** https://github.com/gotenberg/gotenberg
**Образ:** `gotenberg/gotenberg:8` (порт 3000)

Stateless API конвертации в PDF: HTML, Markdown, Office (через LibreOffice), URL → PDF
(рендер Chromium). **API-only** — без пользовательского UI.

## Особенности

- **Нет subdomain** → в реестр портала не попадает (как и rembg). Вызывается из нашего
  бэкенда/internal-тулов по внутренней сети `akron-tools-edge` (например, для «Office → PDF»
  вместо собственного LibreOffice-пайплайна, удалённого в Фазе 3).
- Stateless: файлы не хранит, конвертация по запросу. Порт **3000**.
- Дублирует часть возможностей Stirling-PDF, но как **API** удобнее для программной
  конвертации из портала; Stirling — для интерактивных операций пользователя.

## Установка

```
just tool-install gotenberg && just apply
```

Карточки в портале не появится (API-only).
