import { CommandPalette } from '@browserytools/ui';
import { Outlet, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { AppShell } from '@/components/AppShell';
import { analytics } from '@/lib/analytics';

export function RootLayout() {
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Глобальный хоткей Cmd+K / Ctrl+K открывает палитру команд.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return (
    <AppShell
      onOpenPalette={() => {
        setPaletteOpen(true);
      }}
    >
      <Outlet />
      <CommandPalette
        isOpen={paletteOpen}
        onOpenChange={setPaletteOpen}
        onSelect={(slug) => {
          analytics.track('search_result_clicked', { tool_slug: slug });
          void navigate({ to: '/tools/$slug', params: { slug } });
        }}
      />
    </AppShell>
  );
}
