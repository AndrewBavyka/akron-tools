import { useCallback, useState } from 'react';

import { useJobStatus } from '../components/JobProgress/useJobStatus';
import type { JobStatusPayload } from './jobTypes';
import { uploadFiles } from './useFileUpload';
import { useToolAnalytics } from './useToolAnalytics';

export type JobState = 'idle' | 'uploading' | 'running' | 'success' | 'error';

export interface JobResult {
  downloadUrl: string;
  filename: string;
  /** Метрики результата с бэка (например, размеры/процент сжатия). */
  meta: Record<string, unknown>;
}

export interface JobError {
  code: string;
  message: string;
}

export interface UseJobOptions {
  toolSlug: string;
  apiBaseUrl: string;
  pollIntervalMs?: number;
}

export interface UseJobReturn {
  state: JobState;
  jobId: string | undefined;
  progress: number | undefined;
  phase: string | undefined;
  result: JobResult | undefined;
  error: JobError | undefined;
  start: (files: File[], options?: Record<string, unknown>) => Promise<void>;
  reset: () => void;
}

const filenameFromKey = (key: string | null | undefined): string => {
  if (!key) return 'result';
  const parts = key.split('/');
  return parts[parts.length - 1] ?? 'result';
};

/**
 * End-to-end жизненный цикл задачи инструмента:
 * upload → старт job → polling статуса → результат (presigned URL) либо ошибка.
 *
 * Опрос делегируется `useJobStatus`; этот хук держит верхнеуровневую state-машину
 * (`idle | uploading | running | success | error`) и трекает события (заготовка задачи 08).
 */
export const useJob = ({
  toolSlug,
  apiBaseUrl,
  pollIntervalMs = 1500,
}: UseJobOptions): UseJobReturn => {
  const analytics = useToolAnalytics(toolSlug);

  const [state, setState] = useState<JobState>('idle');
  const [jobId, setJobId] = useState<string | undefined>(undefined);
  const [progress, setProgress] = useState<number | undefined>(undefined);
  const [phase, setPhase] = useState<string | undefined>(undefined);
  const [result, setResult] = useState<JobResult | undefined>(undefined);
  const [error, setError] = useState<JobError | undefined>(undefined);

  const handleComplete = useCallback(
    (payload: JobStatusPayload) => {
      setState('success');
      setProgress(100);
      setResult({
        downloadUrl: payload.result_url ?? '',
        filename: filenameFromKey(payload.result_key),
        meta: payload.result_meta ?? {},
      });
      analytics.complete();
    },
    [analytics],
  );

  const handleError = useCallback(
    (payload: JobStatusPayload) => {
      setState('error');
      setError({
        code: payload.error?.code ?? 'unknown',
        message: payload.error?.message ?? 'Job failed',
      });
      analytics.fail(payload.error?.code ?? 'job_failed');
    },
    [analytics],
  );

  useJobStatus({
    jobId: state === 'running' ? jobId : undefined,
    apiBaseUrl,
    intervalMs: pollIntervalMs,
    onComplete: handleComplete,
    onError: handleError,
  });

  const start = useCallback(
    async (files: File[], options?: Record<string, unknown>): Promise<void> => {
      setState('uploading');
      setError(undefined);
      setResult(undefined);
      setProgress(undefined);
      setPhase(undefined);
      // Приватность: только размеры/счётчики, не имена файлов.
      const totalSizeKb = Math.round(files.reduce((sum, f) => sum + f.size, 0) / 1024);
      analytics.start({ files_count: files.length, total_size_kb: totalSizeKb });

      try {
        const { job_id } = await uploadFiles(apiBaseUrl, toolSlug, files, options);
        setJobId(job_id);
        setState('running');
      } catch (cause) {
        setState('error');
        setError({
          code: 'upload_failed',
          message: cause instanceof Error ? cause.message : 'Upload failed',
        });
        analytics.fail('upload_failed');
      }
    },
    [apiBaseUrl, toolSlug, analytics],
  );

  const reset = useCallback(() => {
    setState('idle');
    setJobId(undefined);
    setProgress(undefined);
    setPhase(undefined);
    setResult(undefined);
    setError(undefined);
  }, []);

  return { state, jobId, progress, phase, result, error, start, reset };
};
