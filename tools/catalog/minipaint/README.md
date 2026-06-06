# minipaint

**Upstream:** https://github.com/viliusle/miniPaint
**Образ:** `pfav/minipaint:latest` (community, nginx + статика, порт 80)

Браузерный графический редактор: слои, фильтры, инструменты выделения и ретуши —
лёгкая альтернатива Photoshop. Полностью клиентский.

## Подводные камни

- **Нет официального образа** от автора. Используем поддерживаемый community-образ
  `pfav/minipaint`. Для закрытого/air-gapped прода рядом лежит свой `Dockerfile`
  (сборка статики из исходников):
  ```
  docker build -t akron/minipaint:local tools/catalog/minipaint
  ```
  затем заменить `image` в `tool.yml` на `akron/minipaint:local` и `just apply`.
- Клиентское приложение: открытые изображения не покидают браузер; серверного хранилища нет.
- Порт контейнера — 80.

## Установка

```
just tool-install minipaint && just apply
```

Откроется по `http://tools-paint.localhost` (dev).
