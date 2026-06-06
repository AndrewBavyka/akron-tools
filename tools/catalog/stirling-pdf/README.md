# stirling-pdf

**Upstream:** https://github.com/Stirling-Tools/Stirling-PDF
**Образ:** `stirlingtools/stirling-pdf:latest-fat` (порт 8080)

Замена iLovePDF: 50+ операций с PDF (страницы, безопасность, конвертация, OCR,
редактирование). Это «якорный» инструмент каталога — закрывает основную долю задач
Phase 2.

## Подводные камни

- **Образ `-fat`** (~1.5 ГБ): включает LibreOffice (Office↔PDF), OCR-движок и шрифты.
  Лёгкий вариант `:latest` не умеет часть конвертаций — для холдинга нужен `-fat`.
- **OCR-языки.** Для распознавания русского нужны tessdata-файлы (`rus.traineddata`,
  `eng.traineddata`) в томе `tessdata`. Скачиваются один раз; без них OCR вернёт ошибку.
- **`DOCKER_ENABLE_SECURITY=false`** — без логина (auth у нас на уровне портала/SSO позже).
  Не публиковать наружу контура.
- **Пути subTools** — фронтенд-роуты Stirling. При мажорном обновлении upstream сверять
  по их UI/доке (https://docs.stirlingpdf.com/functionality/), т.к. часть путей может
  переименоваться.
- `SYSTEM_MAXFILESIZE=500` (МБ) — согласовать с лимитом reverse proxy.

## Установка

```
just tool-install stirling-pdf
just apply
```

Откроется по `http://tools-pdf.localhost` (dev).
