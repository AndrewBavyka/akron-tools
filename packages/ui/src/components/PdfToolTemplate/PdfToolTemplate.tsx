import { Button, Card, ProgressBar, Spinner, Typography } from '@heroui/react';
import { Files } from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useJob } from '../../hooks/useJob';
import { FileDropzone } from '../FileDropzone';
import { ResultPanel } from '../ResultPanel';
import { PdfFilePreview } from './PdfFilePreview';

/** Человекочитаемый размер. */
const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Пропсы формы опций конкретного инструмента. */
export interface OptionsFormProps<Options> {
  value: Options;
  onChange: (next: Options) => void;
  /** Выбранные файлы — форма может зависеть от них (например, число страниц). */
  files: File[];
}

export interface PdfUploadConfig {
  accept: string[];
  maxSize?: number;
  maxFiles?: number;
  minFiles?: number;
}

export interface PdfToolTemplateProps<Options extends Record<string, unknown>> {
  /** Slug инструмента — используется для job/аналитики. */
  toolSlug: string;
  apiBaseUrl: string;
  upload: PdfUploadConfig;
  /** Форма настроек инструмента (между загрузкой и стартом). */
  optionsForm: ComponentType<OptionsFormProps<Options>>;
  defaultOptions: Options;
  /** Валидатор опций; вернёт строку-ошибку или null. */
  validateOptions?: (opts: Options) => string | null;
  /**
   * Кастомная отрисовка выбранных файлов (например, переупорядочивание для merge).
   * По умолчанию — сетка превью PdfFilePreview. Получает текущие файлы и сеттер.
   */
  renderUploaded?: (files: File[], setFiles: (next: File[]) => void) => ReactNode;
  /** Опциональный блок метрик в панели результата (получает result.meta с бэка). */
  renderResultMetrics?: (meta: Record<string, unknown>) => ReactNode;
}

/**
 * Готовый внутренний поток страницы PDF-инструмента: FileDropzone → форма опций → прогресс →
 * результат. Вся механика job — через `useJob` (он же шлёт аналитику tool_*). Только HeroUI.
 *
 * НЕ оборачивает в ToolLayout — это делает страница-роут (`/tools/$slug`). Конкретный инструмент
 * задаёт только `upload`, `optionsForm`, `defaultOptions` — бизнес-логика на бэке (PdfToolService).
 */
export function PdfToolTemplate<Options extends Record<string, unknown>>({
  toolSlug,
  apiBaseUrl,
  upload,
  optionsForm: OptionsForm,
  defaultOptions,
  validateOptions,
  renderUploaded,
  renderResultMetrics,
}: PdfToolTemplateProps<Options>) {
  const { t } = useTranslation('tools');
  const job = useJob({ toolSlug, apiBaseUrl });

  const [files, setFiles] = useState<File[]>([]);
  const [options, setOptions] = useState<Options>(defaultOptions);
  const [optionsError, setOptionsError] = useState<string | undefined>(undefined);

  const reset = (): void => {
    setFiles([]);
    setOptions(defaultOptions);
    setOptionsError(undefined);
    job.reset();
  };

  const handleStart = (): void => {
    const error = validateOptions?.(options) ?? null;
    if (error) {
      setOptionsError(error);
      return;
    }
    setOptionsError(undefined);
    void job.start(files, options);
  };

  const isBusy = job.state === 'uploading' || job.state === 'running';
  const minFiles = upload.minFiles ?? 1;
  const canStart = files.length >= minFiles && !isBusy;

  if (job.state === 'success' && job.result) {
    const metrics = renderResultMetrics?.(job.result.meta);
    return (
      <ResultPanel
        downloadUrl={job.result.downloadUrl}
        filename={job.result.filename}
        onReset={reset}
        {...(metrics ? { metrics } : {})}
      />
    );
  }

  if (isBusy) {
    return (
      <div className="flex flex-col items-center gap-4 py-10" aria-live="polite">
        <Spinner size="lg" color="accent" />
        <Typography type="body" className="font-medium">
          {t('progress.running')}
        </Typography>
        <ProgressBar
          aria-label={t('progress.running')}
          isIndeterminate={job.progress === undefined}
          className="w-full max-w-md"
          {...(job.progress !== undefined ? { value: job.progress } : {})}
        >
          <ProgressBar.Track>
            <ProgressBar.Fill />
          </ProgressBar.Track>
        </ProgressBar>
      </div>
    );
  }

  const isMulti = (upload.maxFiles ?? 1) > 1;
  const appendFiles = (selected: File[]): void => {
    setFiles((prev) => (isMulti ? [...prev, ...selected] : selected));
  };

  // Шаг 1 — загрузка: только drop-зона (фокус на действии, без лишних блоков).
  if (files.length === 0) {
    return (
      <FileDropzone
        accept={upload.accept}
        maxFiles={upload.maxFiles ?? 1}
        {...(upload.maxSize !== undefined ? { maxSize: upload.maxSize } : {})}
        onFilesSelected={appendFiles}
        {...(job.error ? { error: job.error.message } : {})}
      />
    );
  }

  const totalSize = files.reduce((sum, file) => sum + file.size, 0);

  // Шаг 2 — конфигурация в одном экране: сводка по файлам сверху, ниже две колонки —
  // предпросмотр слева и «липкая» панель настроек с кнопкой действия справа (на десктопе
  // настройки и «Выполнить» всегда на виду, листать не нужно).
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-large border border-border bg-surface p-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-medium bg-accent-soft text-accent-soft-foreground">
            <Files className="size-[18px]" aria-hidden={true} />
          </span>
          <div className="min-w-0">
            <Typography type="body-sm" className="font-medium">
              {t('files.count', { count: files.length })}
            </Typography>
            <Typography type="body-xs" color="muted">
              {formatBytes(totalSize)}
            </Typography>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isMulti ? (
            <FileDropzone
              compact={true}
              accept={upload.accept}
              maxFiles={upload.maxFiles ?? 1}
              {...(upload.maxSize !== undefined ? { maxSize: upload.maxSize } : {})}
              onFilesSelected={appendFiles}
            />
          ) : null}
          <Button variant="tertiary" size="sm" onPress={reset}>
            {t('actions.clear')}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_320px] lg:items-start">
        {/* Предпросмотр / управление файлами */}
        <div className="min-w-0">
          {renderUploaded ? (
            renderUploaded(files, setFiles)
          ) : (
            <ul className="flex flex-wrap gap-3">
              {files.map((file) => (
                <li key={`${file.name}-${String(file.size)}`}>
                  <PdfFilePreview file={file} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Настройки + действие — липкая панель справа. */}
        <aside className="space-y-3 lg:sticky lg:top-4">
          <Card>
            <Card.Content className="space-y-4">
              <OptionsForm value={options} onChange={setOptions} files={files} />
              {optionsError ? (
                <Typography type="body-sm" className="text-danger">
                  {optionsError}
                </Typography>
              ) : null}
            </Card.Content>
          </Card>
          <Button size="lg" fullWidth={true} onPress={handleStart} isDisabled={!canStart}>
            {t('actions.run')}
          </Button>
        </aside>
      </div>
    </div>
  );
}
