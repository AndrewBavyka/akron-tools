# drawio (diagrams.net)

**Upstream:** https://github.com/jgraph/drawio
**Образ:** `jgraph/drawio:latest` (порт 8080)

Профессиональный редактор диаграмм: блок-схемы, UML, BPMN, сетевые и ER-схемы. Большая
библиотека фигур и шаблонов.

## Подводные камни

- Образ обслуживает редактор; **хранение файлов** — выбор пользователя (Device/локально).
  Интеграции с облаками (GDrive/OneDrive) в закрытом контуре отключаем — оставляем «Device».
- Порт **8080** (Tomcat). Не путать с Excalidraw (80).
- Для офлайн-работы всё уже в образе; внешние CDN не требуются.

## Установка

```
just tool-install drawio && just apply
```

Откроется по `http://tools-draw.localhost` (dev).
