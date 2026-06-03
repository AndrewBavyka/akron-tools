import { getCategoriesWithCounts, getFavoriteTools } from '@browserytools/tools-registry';
import { resolveIcon } from '@browserytools/ui';
import { Header, Kbd, Label, ListBox, Separator } from '@heroui/react';
import { useNavigate, useRouterState } from '@tanstack/react-router';
import { Flame, Search, Sparkles, Star } from 'lucide-react';
import type { Key } from 'react';
import { useTranslation } from 'react-i18next';

import { analytics } from '@/lib/analytics';
import { CATEGORY_META } from '@/lib/category-colors';

import { UserMenu } from './UserMenu';

/** Класс пункта ListBox: концентричный радиус + bg-default-подсветка активного
 *  (тот же цвет, что и hover у пунктов — заметнее на стеклянном сайдбаре). */
const itemClass = (isActive: boolean): string =>
  `rounded-medium ${isActive ? 'bg-default font-medium text-accent' : ''}`;

interface SidebarProps {
  /** Открыть палитру команд (Cmd+K). Состояние живёт в RootLayout. */
  onOpenPalette: () => void;
}

/**
 * Боковая панель в стиле macOS App Store: liquid-glass-поверхность, поиск-остров,
 * верхняя секция (Актуальное/Популярное/Избранное), категории с цветными иконками
 * и счётчиками, подвал с пользователем, темой и языком.
 *
 * TODO(mobile): на `< md` сайдбар скрыт; полноценный drawer — отдельная задача
 * (см. слим-бар в AppShell, который даёт доступ к поиску и теме на мобильном).
 */
export function Sidebar({ onOpenPalette }: SidebarProps) {
  const { t } = useTranslation(['navigation', 'common']);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const categories = getCategoriesWithCounts();
  const favoritesCount = getFavoriteTools().length;

  const handleAction = (key: Key): void => {
    const k = String(key);
    if (k.startsWith('cat:')) {
      const slug = k.slice(4);
      analytics.track('category_opened', { metadata: { category: slug } });
      void navigate({ to: '/categories/$slug', params: { slug } });
      return;
    }
    const target = k === 'nav:popular' ? '/popular' : k === 'nav:favorites' ? '/favorites' : '/';
    void navigate({ to: target });
  };

  return (
    <aside
      aria-label={t('sidebarTitle')}
      className="sidebar-glass rounded-large m-2 hidden w-55 shrink-0 flex-col overflow-hidden md:flex"
    >
      <div className="flex h-full min-h-0 flex-col gap-2 p-3">
        {/* Поиск — остров цвета карточки (bg-surface), открывает палитру команд (Cmd+K). */}
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label={t('sidebar.search')}
          className="flex items-center gap-2.5 rounded-full border border-border bg-surface px-3 py-2 text-muted transition-colors duration-150 hover:bg-surface-secondary"
        >
          <Search size={14} strokeWidth={2} aria-hidden={true} className="shrink-0" />
          <span className="flex-1 text-left text-sm">{t('sidebar.search')}</span>
          <Kbd variant="light">
            <Kbd.Abbr keyValue="command" />
            <Kbd.Content>K</Kbd.Content>
          </Kbd>
        </button>

        {/* Навигация — скроллится самостоятельно. */}
        <div className="min-h-0 flex-1 overflow-auto" data-scrollbar="thin">
          <ListBox
            aria-label={t('sidebarTitle')}
            selectionMode="none"
            onAction={handleAction}
            className="gap-0.5"
          >
            <ListBox.Item
              id="nav:featured"
              textValue={t('sidebar.featured')}
              className={itemClass(pathname === '/')}
            >
              <Sparkles
                size={15}
                strokeWidth={2}
                aria-hidden={true}
                className="shrink-0 text-muted"
              />
              <Label>{t('sidebar.featured')}</Label>
            </ListBox.Item>
            <ListBox.Item
              id="nav:popular"
              textValue={t('sidebar.popular')}
              className={itemClass(pathname.startsWith('/popular'))}
            >
              <Flame size={15} strokeWidth={2} aria-hidden={true} className="shrink-0 text-muted" />
              <Label>{t('sidebar.popular')}</Label>
            </ListBox.Item>
            <ListBox.Item
              id="nav:favorites"
              textValue={t('sidebar.favorites')}
              className={itemClass(pathname.startsWith('/favorites'))}
            >
              <Star size={15} strokeWidth={2} aria-hidden={true} className="shrink-0 text-muted" />
              <Label>{t('sidebar.favorites')}</Label>
              <span className="ms-auto text-xs text-muted">{favoritesCount}</span>
            </ListBox.Item>

            <Separator className="my-2" />

            <ListBox.Section>
              <Header>{t('sidebar.categories')}</Header>
              {categories.map(({ category, count }) => {
                const meta = CATEGORY_META[category];
                const Icon = resolveIcon(meta.icon);
                const isActive = pathname === `/categories/${category}`;
                return (
                  <ListBox.Item
                    key={category}
                    id={`cat:${category}`}
                    textValue={t(`categories.${category}`)}
                    className={itemClass(isActive)}
                  >
                    <Icon
                      size={15}
                      strokeWidth={2}
                      aria-hidden={true}
                      className="shrink-0"
                      style={{ color: meta.color }}
                    />
                    <Label>{t(`categories.${category}`)}</Label>
                    <span className="ms-auto text-xs text-muted">{count}</span>
                  </ListBox.Item>
                );
              })}
            </ListBox.Section>
          </ListBox>
        </div>

        {/* Подвал: пользователь-«пилюля» с popover (тема + язык). */}
        <div className="mt-auto flex flex-col gap-2">
          <Separator />
          <UserMenu />
        </div>
      </div>
    </aside>
  );
}
