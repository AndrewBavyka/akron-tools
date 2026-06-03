// Публичный API UI-каркаса (`./native` экспортируется отдельной точкой входа).

// Компоненты
export { ToolLayout, ToolHeader, ToolSidebar } from './components/ToolLayout';
export { ToolCard } from './components/ToolCard';
export { FeaturedCard } from './components/FeaturedCard';
export type { FeaturedCardProps } from './components/FeaturedCard';
export { ToolListRow } from './components/ToolListRow';
export type { ToolListRowProps } from './components/ToolListRow';
export { NewcomerCard } from './components/NewcomerCard';
export type { NewcomerCardProps } from './components/NewcomerCard';
export { FileDropzone, FilePreview, useFileValidation } from './components/FileDropzone';
export type {
  FileDropzoneProps,
  FileValidationRules,
  ValidationResult,
} from './components/FileDropzone';
export { JobProgress, useJobStatus } from './components/JobProgress';
export type {
  JobProgressProps,
  UseJobStatusOptions,
  UseJobStatusReturn,
} from './components/JobProgress';
export { ResultPanel } from './components/ResultPanel';
export type { ResultPanelProps } from './components/ResultPanel';
export { ToolErrorBoundary } from './components/ToolErrorBoundary';
export { CommandPalette } from './components/CommandPalette';
export type { CommandPaletteProps } from './components/CommandPalette';
export { PdfToolTemplate, PdfFilePreview } from './components/PdfToolTemplate';
export type {
  PdfToolTemplateProps,
  PdfUploadConfig,
  OptionsFormProps,
} from './components/PdfToolTemplate';
export { PdfPageGrid, PdfPageThumbnail } from './components/PdfPageGrid';
export type { PdfPageGridProps } from './components/PdfPageGrid';

// Аналитика (client-агностичный контекст; реальный клиент даёт приложение)
export { AnalyticsProvider, useAnalytics } from './analytics';
export type { ToolAnalyticsClient, ToolTrackerHandle } from './analytics';

// Хуки
export { useJob, uploadFiles, useToolAnalytics } from './hooks';
export type {
  JobState,
  JobResult,
  JobError,
  UseJobOptions,
  UseJobReturn,
  SubmitResponse,
  JobBackendStatus,
  JobStatusPayload,
} from './hooks';

// Утилиты
export { resolveIcon } from './lib/icons';
export { pickLocalized, normalizeLanguage } from './lib/locale';
export type { UiLanguage } from './lib/locale';
export type { ToolLinkProps, ToolLinkComponent } from './lib/link';

// Примитивы HeroUI (единая точка импорта)
export * as primitives from './primitives';
