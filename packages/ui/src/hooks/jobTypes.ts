/** Статус job на бэкенде (совпадает с `JobStatusEnum` в apps/api). */
export type JobBackendStatus = 'pending' | 'running' | 'success' | 'failure';

/** Ответ `GET /api/v1/jobs/{id}` (подмножество, нужное фронту). */
export interface JobStatusPayload {
  id: string;
  type: string;
  status: JobBackendStatus;
  result_key?: string | null;
  result_url?: string | null;
  /** Метрики результата (например, размеры/процент сжатия). */
  result_meta?: Record<string, unknown> | null;
  error?: { code?: string; message?: string } | null;
  /** Опциональная человекочитаемая фаза (если бэк её сообщает). */
  phase?: string | null;
  /** Опциональный прогресс 0..100 (если бэк его сообщает). */
  progress?: number | null;
}
