import { getToolsByCategory, isEmbeddedTool } from '@browserytools/tools-registry';
import { StarRating, ToolErrorBoundary, ToolLayout, pickLocalized } from '@browserytools/ui';
import { Accordion, Button, Spinner, Typography } from '@heroui/react';
import { useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { ChevronDown, ExternalLink, Play } from 'lucide-react';
import { Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { ReviewsSection } from '@/components/ReviewsSection';
import { ScreenshotCarousel } from '@/components/ScreenshotCarousel';
import { AppLink } from '@/components/AppLink';
import { analytics } from '@/lib/analytics';
import { getCategoryColor } from '@/lib/category-colors';
import { openExternal } from '@/lib/openTool';
import { getToolComponent } from '@/lib/tools';
import { useReviews } from '@/lib/useReviews';
import { useRegistryStatus, useToolBySlug, useTools } from '@/providers/RegistryProvider';
import { NotFound } from '@/routes/not-found';
import { ComingSoon } from '@/tools/ComingSoon';

/** Детальная страница инструмента (App Store-стиль): скриншоты, описание, рейтинг, отзывы. */
export function ToolPage() {
  const { slug } = useParams({ from: '/tools/$slug' });
  const router = useRouter();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation(['tools', 'navigation']);
  const tools = useTools();
  const manifest = useToolBySlug(slug);
  const { isLoading } = useRegistryStatus();
  const reviews = useReviews(slug);
  const exists = manifest !== undefined;

  useEffect(() => {
    if (exists) analytics.track('tool_opened', { tool_slug: slug });
  }, [slug, exists]);

  if (isLoading && !manifest) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }
  if (!manifest) {
    return <NotFound />;
  }

  const related = getToolsByCategory(tools, manifest.category);
  const embedded = isEmbeddedTool(manifest);
  const screenshots = manifest.screenshots ?? [];
  const longDesc = manifest.longDescriptions
    ? pickLocalized(manifest.longDescriptions, i18n.language)
    : pickLocalized(manifest.descriptions, i18n.language);
  const summary = reviews.data?.summary;

  // «Открыть»: embedded iframe → страница запуска (/run); navigate/newtab → внешний URL.
  const openTool = (): void => {
    analytics.track('tool_started', { tool_slug: slug });
    if (embedded && manifest.openMode === 'iframe') {
      void navigate({ to: '/tools/$slug/run', params: { slug } });
    } else if (embedded) {
      openExternal(manifest.url, manifest.openMode === 'newtab');
    }
  };

  const InternalComponent = !embedded ? getToolComponent(slug) : undefined;

  return (
    <ToolLayout
      manifest={manifest}
      linkComponent={AppLink}
      getCategoryColor={getCategoryColor}
      relatedTools={related}
      onBack={() => router.history.back()}
    >
      <div className="flex flex-col gap-8">
        {/* CTA + рейтинг-сводка */}
        <div className="flex flex-wrap items-center gap-4">
          {embedded ? (
            <Button size="lg" onPress={openTool}>
              {manifest.openMode === 'newtab' ? (
                <ExternalLink size={18} aria-hidden={true} />
              ) : (
                <Play size={18} aria-hidden={true} />
              )}
              {t('detail.open')}
            </Button>
          ) : null}
          {summary && summary.count > 0 ? (
            <div className="flex items-center gap-2">
              <StarRating value={summary.average} readOnly size={18} />
              <Typography type="body-sm" color="muted">
                {summary.average.toFixed(1)} · {t('reviews.count', { count: summary.count })}
              </Typography>
            </div>
          ) : null}
        </div>

        {/* Скриншоты */}
        <ScreenshotCarousel
          screenshots={screenshots}
          alt={pickLocalized(manifest.names, i18n.language)}
        />

        {/* Internal-инструмент рендерится прямо тут */}
        {InternalComponent ? (
          <ToolErrorBoundary toolSlug={slug}>
            <Suspense
              fallback={
                <div className="flex justify-center py-12">
                  <Spinner size="lg" color="accent" />
                </div>
              }
            >
              <InternalComponent />
            </Suspense>
          </ToolErrorBoundary>
        ) : !embedded ? (
          <ComingSoon />
        ) : null}

        {/* Описание: коротко — текстом; длинное — в аккордеоне (свёрнут по умолчанию). */}
        <section className="flex flex-col gap-3">
          <Typography.Heading level={2} className="text-lg font-medium">
            {t('detail.about')}
          </Typography.Heading>
          {longDesc.length > 280 ? (
            <Accordion variant="surface" className="w-full">
              <Accordion.Item id="desc">
                <Accordion.Heading>
                  <Accordion.Trigger>
                    {longDesc.slice(0, 120).trimEnd()}…
                    <Accordion.Indicator>
                      <ChevronDown />
                    </Accordion.Indicator>
                  </Accordion.Trigger>
                </Accordion.Heading>
                <Accordion.Panel>
                  <Accordion.Body className="whitespace-pre-line">{longDesc}</Accordion.Body>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>
          ) : (
            <Typography type="body" className="whitespace-pre-line">
              {longDesc}
            </Typography>
          )}
        </section>

        {/* Отзывы — следом за описанием. */}
        <section className="flex flex-col gap-4">
          <Typography.Heading level={2} className="text-lg font-medium">
            {t('detail.reviews')}
          </Typography.Heading>
          <ReviewsSection slug={slug} />
        </section>
      </div>
    </ToolLayout>
  );
}
