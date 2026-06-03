/**
 * Типы событий — зеркало `EventType` на бэкенде (`apps/api/src/api/analytics_events.py`).
 * При добавлении типа править обе стороны.
 */
export type EventType =
  | 'session_started'
  | 'session_ended'
  | 'page_viewed'
  | 'tool_opened'
  | 'tool_started'
  | 'tool_completed'
  | 'tool_failed'
  | 'file_uploaded'
  | 'file_downloaded'
  | 'search_performed'
  | 'search_result_clicked'
  | 'theme_changed'
  | 'language_changed'
  | 'home_section_expanded'
  | 'category_opened';

export type Platform = 'web' | 'windows' | 'macos';

/**
 * Метаданные события. Только обезличенные поля (приватность): размеры, типы,
 * длительности, коды. НЕ кладём имена/содержимое файлов, введённый текст, PII.
 * Бэкенд валидирует тот же набор (`EventMetadata`, extra="forbid").
 */
export interface EventMetadata {
  files_count?: number;
  total_size_kb?: number;
  result_size_kb?: number;
  file_type?: string;
  results_count?: number;
  error_code?: string;
  theme?: string;
  language?: string;
  path?: string;
  /** Секция главной для `home_section_expanded` (`favorites` | `newcomers`). */
  section?: string;
  /** Slug категории для `category_opened` (например, `documents`). */
  category?: string;
}

/** Поля события, задаваемые вызывающим (без авто-полей session/platform/user_agent). */
export interface EventProps {
  tool_slug?: string;
  duration_ms?: number;
  success?: boolean;
  metadata?: EventMetadata;
}

/** Полное событие, как уходит на бэкенд в батче. */
export interface AnalyticsEvent extends EventProps {
  type: EventType;
  session_id: string;
  platform: Platform;
  user_agent: string;
  timestamp: string;
}

export interface AnalyticsConfig {
  /** Базовый URL API (например, env.VITE_API_URL). */
  apiBaseUrl: string;
  /** Платформа выполнения (web/windows/macos). */
  platform: Platform;
  /** Порог батча: при достижении — немедленный flush (по умолчанию 20). */
  batchSize?: number;
  /** Период автосброса очереди в мс (по умолчанию 5000). */
  flushIntervalMs?: number;
}

/** Минимальный интерфейс клиента, который потребляет приложение и UI-kit. */
export interface AnalyticsClient {
  track: (type: EventType, props?: EventProps) => void;
  trackError: (error: Error, context?: Record<string, unknown>) => void;
  trackTool: (slug: string) => ToolTracker;
  flush: () => void;
}

export interface ToolTracker {
  start: (metadata?: EventMetadata) => void;
  complete: (metadata?: EventMetadata) => void;
  fail: (errorCode: string) => void;
}
