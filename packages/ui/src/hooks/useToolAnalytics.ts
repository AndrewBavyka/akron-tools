import { useMemo } from 'react';

import { useAnalytics, type ToolTrackerHandle } from '../analytics/context';

/**
 * Трекер событий конкретного инструмента (`tool_opened/started/completed/failed`).
 *
 * Берёт реальный клиент из `AnalyticsProvider`; без провайдера — no-op. UI-kit
 * не зависит от `@browserytools/analytics-client` (только узкий интерфейс контекста).
 */
export const useToolAnalytics = (toolSlug: string): ToolTrackerHandle => {
  const analytics = useAnalytics();
  // trackTool эмитит tool_opened и засекает время — создаём один раз на slug.
  return useMemo(() => analytics.trackTool(toolSlug), [analytics, toolSlug]);
};
