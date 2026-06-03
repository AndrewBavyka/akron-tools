import { getToolBySlug } from '@browserytools/tools-registry';
import { ToolErrorBoundary, ToolLayout } from '@browserytools/ui';
import { Spinner } from '@heroui/react';
import { useParams, useRouter } from '@tanstack/react-router';
import { Suspense, useEffect } from 'react';

import { AppLink } from '@/components/AppLink';
import { analytics } from '@/lib/analytics';
import { getCategoryColor } from '@/lib/category-colors';
import { NotFound } from '@/routes/not-found';
import { getToolComponent } from '@/lib/tools';
import { ComingSoon } from '@/tools/ComingSoon';

export function ToolPage() {
  const { slug } = useParams({ from: '/tools/$slug' });
  const router = useRouter();
  const manifest = getToolBySlug(slug);
  const exists = manifest !== undefined;

  // tool_opened — единая точка для stub и реальных инструментов (один раз на slug).
  useEffect(() => {
    if (exists) analytics.track('tool_opened', { tool_slug: slug });
  }, [slug, exists]);

  if (!manifest) {
    return <NotFound />;
  }

  const ToolComponent = getToolComponent(slug);

  return (
    <ToolLayout
      manifest={manifest}
      linkComponent={AppLink}
      getCategoryColor={getCategoryColor}
      onBack={() => {
        router.history.back();
      }}
    >
      <ToolErrorBoundary toolSlug={slug}>
        <Suspense
          fallback={
            <div className="flex justify-center py-12">
              <Spinner size="lg" color="accent" />
            </div>
          }
        >
          {ToolComponent ? <ToolComponent /> : <ComingSoon />}
        </Suspense>
      </ToolErrorBoundary>
    </ToolLayout>
  );
}
