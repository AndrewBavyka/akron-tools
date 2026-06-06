import { getToolsByCategory, isEmbeddedTool } from '@browserytools/tools-registry';
import { ToolErrorBoundary, ToolLayout } from '@browserytools/ui';
import { Spinner } from '@heroui/react';
import { useParams, useRouter } from '@tanstack/react-router';
import { Suspense, useEffect } from 'react';

import { AppLink } from '@/components/AppLink';
import { EmbeddedToolFrame } from '@/components/EmbeddedToolFrame';
import { analytics } from '@/lib/analytics';
import { getCategoryColor } from '@/lib/category-colors';
import { openExternal, resolveOpenTarget } from '@/lib/openTool';
import { getToolComponent } from '@/lib/tools';
import { useRegistryStatus, useToolBySlug, useTools } from '@/providers/RegistryProvider';
import { NotFound } from '@/routes/not-found';
import { ComingSoon } from '@/tools/ComingSoon';

export function ToolPage() {
  const { slug } = useParams({ from: '/tools/$slug' });
  const router = useRouter();
  const tools = useTools();
  const manifest = useToolBySlug(slug);
  const { isLoading } = useRegistryStatus();
  const exists = manifest !== undefined;

  // tool_opened — единая точка для всех инструментов (один раз на slug).
  useEffect(() => {
    if (exists) analytics.track('tool_opened', { tool_slug: slug });
  }, [slug, exists]);

  // Embedded navigate/newtab — уводим на внешний URL приложения (без рендера страницы).
  useEffect(() => {
    if (!manifest || !isEmbeddedTool(manifest)) return;
    const target = resolveOpenTarget(manifest);
    if (target.kind === 'external') openExternal(target.url, target.newTab);
  }, [manifest]);

  // Реестр ещё грузится — показываем спиннер, чтобы не мигнуть NotFound.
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

  // Embedded iframe-режим — встраиваем приложение; navigate/newtab уже ушли в useEffect.
  let body;
  if (isEmbeddedTool(manifest)) {
    body =
      manifest.openMode === 'iframe' ? (
        <EmbeddedToolFrame url={manifest.url} title={manifest.names.ru} />
      ) : (
        // navigate/newtab: страница-«переходник» (редирект уже инициирован в useEffect).
        <div className="flex justify-center py-12">
          <Spinner size="lg" color="accent" />
        </div>
      );
  } else {
    const ToolComponent = getToolComponent(slug);
    body = ToolComponent ? <ToolComponent /> : <ComingSoon />;
  }

  return (
    <ToolLayout
      manifest={manifest}
      linkComponent={AppLink}
      getCategoryColor={getCategoryColor}
      relatedTools={related}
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
          {body}
        </Suspense>
      </ToolErrorBoundary>
    </ToolLayout>
  );
}
