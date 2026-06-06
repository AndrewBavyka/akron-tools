# excalidraw

**Upstream:** https://github.com/excalidraw/excalidraw
**Образ:** `excalidraw/excalidraw:latest` (порт 80)

Виртуальная доска: схемы, вайрфреймы, наброски в характерном «рисованном» стиле.

## Подводные камни

- **Клиентское SPA**: рисунки хранятся в localStorage браузера. Серверного хранилища/шаринга
  в этом образе нет (фича Excalidraw+ и excalidraw-room — отдельные сервисы, не разворачиваем).
- Совместное редактирование в реальном времени требует `excalidraw-room` (WebSocket) —
  пока не входит в каталог.
- Порт контейнера — 80 (nginx со статикой).

## Установка

```
just tool-install excalidraw && just apply
```

Откроется по `http://tools-board.localhost` (dev).
