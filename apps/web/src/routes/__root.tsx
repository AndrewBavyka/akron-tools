import { CommandPalette } from '@browserytools/ui';
import { Outlet, useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

import { AppShell } from '@/components/AppShell';
import { analytics } from '@/lib/analytics';
import { openExternal, resolveOpenTarget } from '@/lib/openTool';
import { useTools } from '@/providers/RegistryProvider';

export function RootLayout() {
  const navigate = useNavigate();
  const tools = useTools();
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
        tools={tools}
        onSelect={(tool, subTool) => {
          analytics.track('search_result_clicked', { tool_slug: tool.slug });
          const target = resolveOpenTarget(tool, subTool);
          if (target.kind === 'route') {
            void navigate({ to: '/tools/$slug', params: { slug: target.slug } });
          } else {
            openExternal(target.url, target.newTab);
          }
        }}
      />
    </AppShell>
  );
}
