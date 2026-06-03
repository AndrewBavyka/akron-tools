import { AnalyticsProvider } from '@browserytools/ui';
import type { ReactNode } from 'react';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { analytics } from '@/lib/analytics';

import { LocaleProvider } from './LocaleProvider';

/** Композиция провайдеров приложения. ErrorBoundary снаружи, чтобы ловить и ошибки локали. */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <AnalyticsProvider client={analytics}>
        <LocaleProvider>{children}</LocaleProvider>
      </AnalyticsProvider>
    </ErrorBoundary>
  );
}
