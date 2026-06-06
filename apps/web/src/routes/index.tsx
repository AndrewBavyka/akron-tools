import { type ToolManifest } from '@browserytools/tools-registry';
import {
  FeaturedCard,
  NewcomerCard,
  ToolListRow,
  pickLocalized,
  resolveIcon,
} from '@browserytools/ui';
import { Button, Separator, Typography } from '@heroui/react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { AppLink } from '@/components/AppLink';
import { analytics } from '@/lib/analytics';
import { getCategoryColor } from '@/lib/category-colors';
import { useFavorites, useFeatured, useRecent, useTools } from '@/providers/RegistryProvider';

/** Стили двух Featured-карточек (градиент + тон текста + ключ киккера). */
const FEATURED_STYLES = [
  {
    gradient: 'bg-linear-to-br from-indigo-950 to-indigo-600',
    tone: 'text-indigo-200',
    glow: '#6366f1',
    kicker: 'featured.kicker.editor',
  },
  {
    gradient: 'bg-linear-to-br from-pink-950 to-pink-600',
    tone: 'text-pink-200',
    glow: '#ec4899',
    kicker: 'featured.kicker.start',
  },
] as const;

/** Добавляет инструменты из общего списка, чтобы добить секцию до `size` без дублей. */
function backfill(primary: ToolManifest[], allTools: ToolManifest[], size: number): ToolManifest[] {
  const seen = new Set(primary.map((t) => t.slug));
  const rest = allTools.filter((t) => !seen.has(t.slug));
  return [...primary, ...rest].slice(0, size);
}

export function HomePage() {
  const { t, i18n } = useTranslation(['home', 'navigation', 'common']);
  const lng = i18n.language;

  const allTools = useTools();
  const featuredTools = useFeatured();
  const favoriteTools = useFavorites();
  const recentTools = useRecent(30);

  const featured = useMemo(() => backfill(featuredTools, allTools, 2), [featuredTools, allTools]);
  const favorites = useMemo(() => backfill(favoriteTools, allTools, 6), [favoriteTools, allTools]);
  const newcomers = useMemo(() => backfill(recentTools, allTools, 4), [recentTools, allTools]);

  const categoryLabel = (tool: ToolManifest): string => t(`navigation:categories.${tool.category}`);

  return (
    <div>
      {/* Шапка страницы */}
      <div className="flex items-center justify-between px-6 pt-5">
        <Typography.Heading level={1} className="text-2xl font-medium">
          {t('home:title')}
        </Typography.Heading>
        <div className="flex items-center gap-1">
          <Button
            isIconOnly={true}
            variant="ghost"
            aria-label={t('home:nav.back')}
            onPress={() => {
              window.history.back();
            }}
          >
            <ArrowLeft size={18} strokeWidth={2} aria-hidden={true} />
          </Button>
          <Button
            isIconOnly={true}
            variant="ghost"
            aria-label={t('home:nav.forward')}
            onPress={() => {
              window.history.forward();
            }}
          >
            <ArrowRight size={18} strokeWidth={2} aria-hidden={true} />
          </Button>
        </div>
      </div>

      <div className="px-6 py-5">
        {/* Featured-витрина (заголовок секции — общий H1 страницы выше). */}
        <section aria-label={t('home:title')}>
          <div className="grid grid-cols-2 gap-4">
            {FEATURED_STYLES.map((style, i) => {
              const tool = featured[i];
              if (!tool) return null;
              return (
                <FeaturedCard
                  key={tool.slug}
                  kicker={t(`home:${style.kicker}`)}
                  title={pickLocalized(tool.names, lng)}
                  subtitle={pickLocalized(tool.descriptions, lng)}
                  icon={resolveIcon(tool.icon)}
                  to={`/tools/${tool.slug}`}
                  linkComponent={AppLink}
                  gradientClassName={style.gradient}
                  toneClassName={style.tone}
                  glowColor={style.glow}
                />
              );
            })}
          </div>
        </section>

        {/* Наши любимые инструменты */}
        <section className="mt-8" aria-labelledby="home-favorites">
          <div className="flex items-center justify-between">
            <Typography.Heading id="home-favorites" level={2} className="text-base font-medium">
              {t('home:favorites.title')}
            </Typography.Heading>
            <Link
              to="/favorites"
              className="text-sm text-accent no-underline hover:underline"
              onClick={() => {
                analytics.track('home_section_expanded', { metadata: { section: 'favorites' } });
              }}
            >
              {t('home:favorites.seeAll')}
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-6">
            {favorites.map((tool, i) => (
              <Fragment key={tool.slug}>
                <div>
                  {i >= 2 ? <Separator /> : null}
                  <ToolListRow
                    manifest={tool}
                    categoryLabel={categoryLabel(tool)}
                    color={getCategoryColor(tool.category)}
                    openLabel={t('home:openTool')}
                    linkComponent={AppLink}
                  />
                </div>
              </Fragment>
            ))}
          </div>
        </section>

        {/* Новинки месяца */}
        <section className="mt-8" aria-labelledby="home-newcomers">
          <div className="flex items-center justify-between">
            <Typography.Heading id="home-newcomers" level={2} className="text-base font-medium">
              {t('home:newcomers.title')}
            </Typography.Heading>
            <Link
              to="/popular"
              className="text-sm text-accent no-underline hover:underline"
              onClick={() => {
                analytics.track('home_section_expanded', { metadata: { section: 'newcomers' } });
              }}
            >
              {t('home:favorites.seeAll')}
            </Link>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-3">
            {newcomers.map((tool) => (
              <NewcomerCard
                key={tool.slug}
                manifest={tool}
                categoryLabel={categoryLabel(tool)}
                color={getCategoryColor(tool.category)}
                linkComponent={AppLink}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
