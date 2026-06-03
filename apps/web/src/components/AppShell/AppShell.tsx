import { Typography } from '@heroui/react';
import { Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { Sidebar } from './Sidebar';

interface AppShellProps {
  children: ReactNode;
  /** Открыть палитру команд (Cmd+K). Состояние живёт в RootLayout. */
  onOpenPalette: () => void;
}

/**
 * Каркас приложения в стиле macOS App Store: сайдбар слева + скроллируемый контент.
 * Верхнего app-бара нет — идентичность и переключатели живут в сайдбаре.
 *
 * На `< md` сайдбар скрыт; вместо него — слим-бар с доступом к поиску (палитре).
 * Полноценный mobile-drawer категорий — TODO (см. Sidebar).
 */
export function AppShell({ children, onOpenPalette }: AppShellProps) {
  const { t } = useTranslation(['navigation', 'common']);

  return (
    <div className="app-surface flex h-dvh flex-col text-foreground">
      {/* Слим-бар только на мобильном. */}
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4 md:hidden">
        <img src="/favicon.svg" alt="" aria-hidden={true} className="size-6" />
        <Typography type="body" weight="medium">
          {t('common:appName')}
        </Typography>
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label={t('sidebar.search')}
          className="ms-auto flex size-9 items-center justify-center rounded-medium text-muted transition-colors duration-150 hover:text-foreground"
        >
          <Search size={18} strokeWidth={2} aria-hidden={true} />
        </button>
      </header>

      <div className="flex min-h-0 flex-1">
        <Sidebar onOpenPalette={onOpenPalette} />
        <main
          className="min-w-0 flex-1 overflow-auto"
          data-scrollbar="thin"
          // Слайд переходов применяется только к контенту (сайдбар остаётся на месте).
          style={{ viewTransitionName: 'main-content' }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
