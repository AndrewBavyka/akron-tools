import { Switch } from '@heroui/react';
import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { analytics } from '@/lib/analytics';
import { getResolvedTheme, setThemePreference, type ResolvedTheme } from '@/lib/theme';

export function ThemeToggle() {
  const { t } = useTranslation('common');
  const [theme, setTheme] = useState<ResolvedTheme>(() => getResolvedTheme());
  const isDark = theme === 'dark';

  const handleChange = (selected: boolean): void => {
    const next: ResolvedTheme = selected ? 'dark' : 'light';
    setThemePreference(next);
    setTheme(next);
    analytics.track('theme_changed', { metadata: { theme: next } });
  };

  return (
    <Switch aria-label={t('theme.toggle')} isSelected={isDark} onChange={handleChange}>
      <Switch.Control>
        <Switch.Thumb>
          <Switch.Icon>
            {isDark ? (
              <Moon className="size-3" aria-hidden={true} />
            ) : (
              <Sun className="size-3" aria-hidden={true} />
            )}
          </Switch.Icon>
        </Switch.Thumb>
      </Switch.Control>
    </Switch>
  );
}
