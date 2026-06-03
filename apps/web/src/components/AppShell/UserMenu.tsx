import { Avatar, Popover, Separator, Typography } from '@heroui/react';
import { User } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { LanguageSwitch } from '@/components/LanguageSwitch';

import { ThemeToggle } from './ThemeToggle';

/**
 * Подвал сайдбара: пользователь-«пилюля». По клику открывается popover с
 * переключателями темы и языка (как меню профиля в macOS App Store).
 *
 * Тема и язык — существующие компоненты (`ThemeToggle`/`LanguageSwitch`), их аналитика
 * (`theme_changed` / `language_changed`) сохраняется без изменений.
 *
 * TODO(auth): имя берём-заглушку из i18n; заменить на данные из /auth/me, когда появится хук.
 */
export function UserMenu() {
  const { t } = useTranslation(['navigation', 'common']);

  return (
    <Popover>
      <Popover.Trigger
        aria-label={t('common:profile.label')}
        className="flex w-full items-center gap-2.5 rounded-large px-2.5 py-2 text-left transition-colors duration-150 hover:bg-surface-secondary"
      >
        <Avatar size="sm">
          <Avatar.Fallback>
            <User className="size-4" aria-hidden={true} />
          </Avatar.Fallback>
        </Avatar>
        <span className="flex-1 truncate text-sm font-medium">{t('sidebar.user')}</span>
      </Popover.Trigger>
      <Popover.Content className="w-64" placement="top">
        <Popover.Dialog>
          <div className="flex items-center justify-between gap-3">
            <Typography type="body-sm">{t('common:theme.label')}</Typography>
            <ThemeToggle />
          </div>
          <Separator className="my-3" />
          <div className="flex items-center justify-between gap-3">
            <Typography type="body-sm">{t('common:language.label')}</Typography>
            <LanguageSwitch />
          </div>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
