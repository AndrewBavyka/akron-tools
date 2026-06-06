import { AnalyticsProvider } from '@browserytools/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { ErrorBoundary } from '@/components/ErrorBoundary';
import { analytics } from '@/lib/analytics';

import { LocaleProvider } from './LocaleProvider';
import { RegistryProvider } from './RegistryProvider';

/** Композиция провайдеров приложения. ErrorBoundary снаружи, чтобы ловить и ошибки локали. */
export function AppProviders({ children }: { children: ReactNode }) {
  // QueryClient создаём один раз на маунт приложения (не на каждый рендер).
  const [queryClient] = useState(() => new QueryClient());

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AnalyticsProvider client={analytics}>
          <RegistryProvider>
            <LocaleProvider>{children}</LocaleProvider>
          </RegistryProvider>
        </AnalyticsProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
