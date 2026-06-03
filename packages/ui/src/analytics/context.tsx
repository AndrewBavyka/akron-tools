import { createContext, useContext, type ReactNode } from 'react';

/**
 * Минимальный интерфейс трекера для UI-kit. Сделан намеренно узким, чтобы UI-kit
 * НЕ зависел от `@browserytools/analytics-client` — приложение прокидывает реальный
 * клиент через провайдер (он структурно реализует этот интерфейс), а по умолчанию
 * работает no-op (например, в Storybook/тестах без аналитики).
 */
export interface ToolTrackerHandle {
  start: (metadata?: Record<string, unknown>) => void;
  complete: (metadata?: Record<string, unknown>) => void;
  fail: (errorCode: string) => void;
}

export interface ToolAnalyticsClient {
  trackTool: (slug: string) => ToolTrackerHandle;
  trackError: (error: Error, context?: Record<string, unknown>) => void;
}

const NOOP_TRACKER: ToolTrackerHandle = {
  start: () => undefined,
  complete: () => undefined,
  fail: () => undefined,
};

const NOOP_CLIENT: ToolAnalyticsClient = {
  trackTool: () => NOOP_TRACKER,
  trackError: () => undefined,
};

const AnalyticsContext = createContext<ToolAnalyticsClient>(NOOP_CLIENT);

export function AnalyticsProvider({
  client,
  children,
}: {
  client: ToolAnalyticsClient;
  children: ReactNode;
}) {
  return <AnalyticsContext.Provider value={client}>{children}</AnalyticsContext.Provider>;
}

/** Доступ к трекеру внутри UI-kit. Без провайдера — no-op. */
export const useAnalytics = (): ToolAnalyticsClient => useContext(AnalyticsContext);
