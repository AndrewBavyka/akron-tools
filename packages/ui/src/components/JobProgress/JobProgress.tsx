import { Button, ProgressBar, Spinner, Typography } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import type { JobStatusPayload } from '../../hooks/jobTypes';
import { useJobStatus } from './useJobStatus';

export interface JobProgressProps {
  jobId: string | undefined;
  apiBaseUrl: string;
  intervalMs?: number;
  onComplete?: (payload: JobStatusPayload) => void;
  onError?: (payload: JobStatusPayload) => void;
  /** Колбэк отмены (UI-заглушка под будущий cancel-эндпоинт). */
  onCancel?: () => void;
}

/**
 * Компонент опроса статуса задачи: крутит прогресс/спиннер, показывает фазу,
 * вызывает onComplete/onError. Кнопка отмены — заготовка (бэка отмены пока нет).
 */
export function JobProgress({
  jobId,
  apiBaseUrl,
  intervalMs,
  onComplete,
  onError,
  onCancel,
}: JobProgressProps) {
  const { t } = useTranslation('tools');
  const { payload, isPolling } = useJobStatus({
    jobId,
    apiBaseUrl,
    ...(intervalMs !== undefined ? { intervalMs } : {}),
    ...(onComplete ? { onComplete } : {}),
    ...(onError ? { onError } : {}),
  });

  const phase = payload?.phase ?? undefined;
  const progress = payload?.progress ?? undefined;

  return (
    <div className="flex flex-col items-center gap-4 py-6" aria-live="polite">
      <div className="flex items-center gap-3">
        <Spinner size="md" color="accent" />
        <Typography type="body" className="font-medium">
          {phase ?? t('progress.running')}
        </Typography>
      </div>

      <ProgressBar
        aria-label={t('progress.running')}
        isIndeterminate={progress === undefined}
        className="w-full max-w-md"
        {...(progress !== undefined ? { value: progress } : {})}
      >
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>

      {onCancel ? (
        <Button variant="tertiary" size="sm" onPress={onCancel} isDisabled={!isPolling}>
          {t('progress.cancel')}
        </Button>
      ) : null}
    </div>
  );
}
