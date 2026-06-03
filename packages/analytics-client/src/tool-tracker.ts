import type { AnalyticsClient, ToolTracker } from './types';

/**
 * Типизированный helper: создаёт трекер инструмента поверх клиента.
 * Эквивалент `client.trackTool(slug)`, выделен для удобного импорта в UI-kit.
 */
export const createToolTracker = (client: AnalyticsClient, slug: string): ToolTracker =>
  client.trackTool(slug);
