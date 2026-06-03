import { Card, ProgressBar, Typography } from '@heroui/react';
import { AlertCircle, Plus, Upload } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import type { Accept } from 'react-dropzone';
import { useTranslation } from 'react-i18next';

import { useFileValidation } from './useFileValidation';

const DEFAULT_MAX_SIZE = 100 * 1024 * 1024; // 100 MB

export interface FileDropzoneProps {
  /** Допустимые расширения: ['.pdf', '.docx']. */
  accept: string[];
  /** Максимальный размер файла в байтах (по умолчанию 100 МБ). */
  maxSize?: number;
  /** Максимальное число файлов (по умолчанию 1). */
  maxFiles?: number;
  onFilesSelected: (files: File[]) => void;
  /** Идёт загрузка — показываем прогресс и блокируем зону. */
  loading?: boolean;
  /** Прогресс загрузки 0..100 (если не задан и loading — индетерминированный). */
  progress?: number;
  /** Внешняя ошибка (например, от API). Перекрывает ошибку валидации. */
  error?: string;
  /** Компактный режим: слим-кнопка «Добавить файлы» вместо большой drop-зоны. */
  compact?: boolean;
}

/** Преобразует список расширений в формат `accept` для react-dropzone (фильтр диалога). */
// Сопоставление расширений известным MIME-типам (react-dropzone хочет MIME-ключи).
const EXT_TO_MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

const toAccept = (extensions: string[]): Accept | undefined => {
  if (extensions.length === 0) return undefined;
  // Группируем расширения по MIME; неизвестные оставляем под application/octet-stream.
  const map: Record<string, string[]> = {};
  for (const ext of extensions) {
    const mime = EXT_TO_MIME[ext.toLowerCase()] ?? 'application/octet-stream';
    (map[mime] ??= []).push(ext);
  }
  return map;
};

/**
 * Drag-and-drop загрузка файлов. Механика DnD/клика — headless `react-dropzone`,
 * весь визуал — HeroUI (`Card`, `ProgressBar`, `Typography`). Валидация —
 * через `useFileValidation` (детерминированно, с локализованными ошибками).
 */
export function FileDropzone({
  accept,
  maxSize = DEFAULT_MAX_SIZE,
  maxFiles = 1,
  onFilesSelected,
  loading = false,
  progress,
  error,
  compact = false,
}: FileDropzoneProps) {
  const { t } = useTranslation('tools');
  const [validationError, setValidationError] = useState<string | undefined>(undefined);

  const validate = useFileValidation({ accept, maxSize, maxFiles });

  const onDrop = useCallback(
    (accepted: File[]) => {
      setValidationError(undefined);
      const result = validate(accepted);
      if (result.error) {
        setValidationError(result.error);
        return;
      }
      if (result.valid.length > 0) {
        onFilesSelected(result.valid);
      }
    },
    [validate, onFilesSelected],
  );

  const dropzoneAccept = useMemo(() => toAccept(accept), [accept]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: maxFiles > 1,
    disabled: loading,
    ...(dropzoneAccept ? { accept: dropzoneAccept } : {}),
  });

  const shownError = error ?? validationError;

  // Компактный режим: слим pill «Добавить файлы» (для шага конфигурации после загрузки).
  if (compact) {
    return (
      <div className="flex flex-col items-start gap-1">
        <div
          {...getRootProps()}
          className="flex cursor-pointer items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm text-muted transition-colors duration-150 hover:bg-surface-secondary hover:text-foreground"
        >
          <input {...getInputProps()} aria-label={t('actions.add')} />
          <Plus className="size-4" aria-hidden={true} />
          {t('actions.add')}
        </div>
        {shownError ? (
          <Typography type="body-sm" className="text-danger">
            {shownError}
          </Typography>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Card
        {...getRootProps()}
        className={[
          'cursor-pointer border-2 border-dashed text-center transition-colors',
          isDragActive ? 'border-accent bg-accent-soft' : 'border-border',
          loading ? 'pointer-events-none opacity-60' : '',
        ].join(' ')}
      >
        <Card.Content className="flex flex-col items-center gap-3 py-10">
          <input {...getInputProps()} aria-label={t('dropzone.inputLabel')} />
          <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground">
            <Upload className="size-6" aria-hidden={true} />
          </span>
          <Typography type="body" className="font-medium">
            {isDragActive ? t('dropzone.dropHere') : t('dropzone.prompt')}
          </Typography>
          <Typography type="body-sm" color="muted">
            {t('dropzone.hint', {
              types: accept.join(', ') || t('dropzone.anyType'),
              size: (maxSize / (1024 * 1024)).toFixed(0),
            })}
          </Typography>
        </Card.Content>
      </Card>

      {loading ? (
        <ProgressBar
          aria-label={t('dropzone.uploading')}
          isIndeterminate={progress === undefined}
          className="w-full"
          {...(progress !== undefined ? { value: progress } : {})}
        >
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      ) : null}

      {shownError ? (
        <div className="flex items-center gap-2 text-danger" role="alert">
          <AlertCircle className="size-4 shrink-0" aria-hidden={true} />
          <Typography type="body-sm" className="text-danger">
            {shownError}
          </Typography>
        </div>
      ) : null}
    </div>
  );
}
