import { useEffect, useRef, useState } from 'react';

import type { JobStatusPayload } from '../../hooks/jobTypes';

export interface UseJobStatusOptions {
  jobId: string | undefined;
  apiBaseUrl: string;
  /** Интервал опроса в миллисекундах. */
  intervalMs?: number;
  onComplete?: (payload: JobStatusPayload) => void;
  onError?: (payload: JobStatusPayload) => void;
}

export interface UseJobStatusReturn {
  payload: JobStatusPayload | undefined;
  isPolling: boolean;
}

const TERMINAL = new Set<JobStatusPayload['status']>(['success', 'failure']);

/**
 * Опрашивает `GET /api/v1/jobs/{id}` пока job не завершится (success/failure).
 * Останавливается и чистит таймер на unmount или при достижении терминального статуса.
 */
export const useJobStatus = ({
  jobId,
  apiBaseUrl,
  intervalMs = 1500,
  onComplete,
  onError,
}: UseJobStatusOptions): UseJobStatusReturn => {
  const [payload, setPayload] = useState<JobStatusPayload | undefined>(undefined);
  const [isPolling, setIsPolling] = useState(false);

  // Держим колбэки в ref, чтобы их пересоздание не перезапускало polling.
  const onCompleteRef = useRef(onComplete);
  const onErrorRef = useRef(onError);
  onCompleteRef.current = onComplete;
  onErrorRef.current = onError;

  useEffect(() => {
    if (!jobId) {
      setIsPolling(false);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setIsPolling(true);

    const poll = async (): Promise<void> => {
      try {
        const url = new URL(`/api/v1/jobs/${jobId}`, apiBaseUrl);
        const response = await fetch(url);
        if (!response.ok) throw new Error(String(response.status));
        const data = (await response.json()) as JobStatusPayload;
        if (cancelled) return;

        setPayload(data);

        if (TERMINAL.has(data.status)) {
          setIsPolling(false);
          if (data.status === 'success') onCompleteRef.current?.(data);
          else onErrorRef.current?.(data);
          return;
        }
      } catch {
        // Сетевые ошибки не валят polling — пробуем снова на следующем тике.
      }
      if (!cancelled) timer = setTimeout(() => void poll(), intervalMs);
    };

    void poll();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [jobId, apiBaseUrl, intervalMs]);

  return { payload, isPolling };
};
