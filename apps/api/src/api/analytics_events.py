import enum


class EventType(enum.StrEnum):
    """Закрытый список типов событий аналитики.

    Добавление нового типа = правка этого enum (+ при необходимости миграция/схема).
    Хранится в БД как строка (`event_logs.event_type`), не как PG enum — чтобы добавление
    значения не требовало ALTER TYPE.
    """

    # Сессия
    SESSION_STARTED = "session_started"
    SESSION_ENDED = "session_ended"

    # Навигация
    PAGE_VIEWED = "page_viewed"

    # Инструменты
    TOOL_OPENED = "tool_opened"
    TOOL_STARTED = "tool_started"
    TOOL_COMPLETED = "tool_completed"
    TOOL_FAILED = "tool_failed"

    # Файлы
    FILE_UPLOADED = "file_uploaded"
    FILE_DOWNLOADED = "file_downloaded"

    # Поиск
    SEARCH_PERFORMED = "search_performed"
    SEARCH_RESULT_CLICKED = "search_result_clicked"

    # UI
    THEME_CHANGED = "theme_changed"
    LANGUAGE_CHANGED = "language_changed"

    # Главная / навигация по разделам
    HOME_SECTION_EXPANDED = "home_section_expanded"
    CATEGORY_OPENED = "category_opened"
