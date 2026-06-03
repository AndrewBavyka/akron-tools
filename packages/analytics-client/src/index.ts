import { Analytics } from './client';
import type { AnalyticsClient, AnalyticsConfig } from './types';

export { Analytics } from './client';
export { attachGlobalErrorHandlers } from './error-handler';
export { createToolTracker } from './tool-tracker';
export { getOrCreateSessionId } from './session';
export type {
  AnalyticsClient,
  AnalyticsConfig,
  AnalyticsEvent,
  EventMetadata,
  EventProps,
  EventType,
  Platform,
  ToolTracker,
} from './types';

/** Фабрика клиента аналитики. */
export const createAnalytics = (config: AnalyticsConfig): AnalyticsClient => new Analytics(config);
