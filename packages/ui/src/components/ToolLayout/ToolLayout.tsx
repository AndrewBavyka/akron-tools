import type { ToolCategory, ToolManifest } from '@browserytools/tools-registry';
import { Button, Typography } from '@heroui/react';
import { ChevronLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import type { ToolLinkComponent } from '../../lib/link';
import { pickLocalized } from '../../lib/locale';
import { CategoryGlassTile } from '../CategoryGlassTile';
import { ToolHeader } from './ToolHeader';

interface ToolLayoutProps {
  manifest: ToolManifest;
  children: ReactNode;
  /** Опциональный сайдбар настроек инструмента. */
  sidebar?: ReactNode;
  /** Компонент-ссылка (TanStack Router Link) для SPA-навигации. */
  linkComponent: ToolLinkComponent;
  /** Резолвер цвета категории (карта живёт в apps/web). */
  getCategoryColor: (category: ToolCategory) => string;
  /**
   * Похожие инструменты (той же категории, без текущего). Передаются из портала —
   * UI-kit не обращается к реестру напрямую (реестр грузится в рантайме).
   */
  relatedTools?: ToolManifest[];
  /** Обработчик «назад». По умолчанию — `window.history.back()`. */
  onBack?: () => void;
}

/**
 * Каркас страницы инструмента: кнопка «назад» (как в App Store) → крупная шапка →
 * (контент + опц. сайдбар) → компактные «похожие» той же категории.
 *
 * Отступы контейнера совпадают с главной (`px-6 py-5`). Хлебных крошек нет — назад
 * ведёт история (бесшовно через View Transitions, см. router.tsx).
 */
export function ToolLayout({
  manifest,
  children,
  sidebar,
  linkComponent: Link,
  getCategoryColor,
  relatedTools = [],
  onBack,
}: ToolLayoutProps) {
  const { t, i18n } = useTranslation(['tools', 'navigation']);
  const related = relatedTools.filter((m) => m.slug !== manifest.slug);
  const categoryName = (category: ToolCategory): string => t(`navigation:categories.${category}`);

  const goBack = (): void => {
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== 'undefined') window.history.back();
  };

  return (
    <div className="px-6 py-5">
      <Button
        isIconOnly={true}
        variant="secondary"
        className="rounded-full"
        aria-label={t('tools:back')}
        onPress={goBack}
      >
        <ChevronLeft size={18} strokeWidth={2} aria-hidden={true} />
      </Button>

      <div className="mt-4">
        <ToolHeader
          manifest={manifest}
          color={getCategoryColor(manifest.category)}
          categoryLabel={categoryName(manifest.category)}
        />
      </div>

      <div className={`mt-6 ${sidebar ? 'grid gap-6 lg:grid-cols-[1fr_320px]' : ''}`}>
        <div className="min-w-0">{children}</div>
        {sidebar ? <aside className="min-w-0">{sidebar}</aside> : null}
      </div>

      {related.length > 0 ? (
        <section className="mt-8">
          <Typography.Heading level={2} className="text-base font-medium">
            {t('tools:relatedTools')}
          </Typography.Heading>
          {/* Компактные строки: маленький значок + название + категория. */}
          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {related.map((m) => {
              const name = pickLocalized(m.names, i18n.language);
              return (
                <Link
                  key={m.slug}
                  to={`/tools/${m.slug}`}
                  aria-label={name}
                  className="flex items-center gap-2.5 rounded-medium p-2 no-underline transition-colors duration-150 hover:bg-surface-secondary"
                >
                  <CategoryGlassTile
                    icon={resolveIcon(m.icon)}
                    color={getCategoryColor(m.category)}
                    iconSize={18}
                    className="size-9"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] leading-tight font-medium">
                      {name}
                    </span>
                    <span className="block truncate text-[11px] text-muted">
                      {categoryName(m.category)}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
