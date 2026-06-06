import { isEmbeddedTool } from '@browserytools/tools-registry';
import { pickLocalized } from '@browserytools/ui';
import { Button, Spinner, Tooltip } from '@heroui/react';
import { useNavigate, useParams, useRouter } from '@tanstack/react-router';
import { ArrowLeft, Expand, ExternalLink } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { openExternal } from '@/lib/openTool';
import { useRegistryStatus, useToolBySlug } from '@/providers/RegistryProvider';
import { NotFound } from '@/routes/not-found';

/**
 * Запуск embedded-инструмента в iframe на всю область портала, с тонкой панелью
 * сверху: «Назад» (в деталку) и «Во весь экран» (Fullscreen API — скрывает хаб целиком).
 * Инструменты navigate/newtab сюда не приходят (открываются внешне из деталки).
 */
export function ToolRunPage() {
  const { slug } = useParams({ from: '/tools/$slug/run' });
  const navigate = useNavigate();
  const router = useRouter();
  const { t, i18n } = useTranslation('tools');
  const manifest = useToolBySlug(slug);
  const { isLoading } = useRegistryStatus();
  const frameWrapRef = useRef<HTMLDivElement>(null);

  // Если инструмент navigate/newtab — здесь его не рендерим, уводим на внешний URL.
  // replace: не оставляем /run в истории, чтобы «Назад» работала предсказуемо.
  useEffect(() => {
    if (manifest && isEmbeddedTool(manifest) && manifest.openMode !== 'iframe') {
      openExternal(manifest.url, manifest.openMode === 'newtab');
      void navigate({ to: '/tools/$slug', params: { slug }, replace: true });
    }
  }, [manifest, slug, navigate]);

  if (isLoading && !manifest) {
    return (
      <div className="flex justify-center py-12">
        <Spinner size="lg" color="accent" />
      </div>
    );
  }
  if (!manifest || !isEmbeddedTool(manifest)) {
    return <NotFound />;
  }

  const title = pickLocalized(manifest.names, i18n.language);
  const enterFullscreen = (): void => {
    void frameWrapRef.current?.requestFullscreen?.();
  };

  return (
    <div className="flex h-[calc(100vh-1rem)] flex-col gap-2 p-2">
      <div className="flex items-center gap-2 px-1">
        <Button variant="ghost" size="sm" onPress={() => router.history.back()}>
          <ArrowLeft size={16} aria-hidden={true} />
          {t('detail.back')}
        </Button>
        <span className="text-sm font-medium">{title}</span>
        <div className="ms-auto flex items-center gap-1">
          <Button variant="ghost" size="sm" onPress={enterFullscreen}>
            <Expand size={16} aria-hidden={true} />
            {t('detail.fullscreen')}
          </Button>
          <Tooltip>
            <Tooltip.Trigger>
              <Button variant="ghost" size="sm" onPress={() => openExternal(manifest.url, true)}>
                <ExternalLink size={16} aria-hidden={true} />
                {t('detail.openExternal')}
              </Button>
            </Tooltip.Trigger>
            <Tooltip.Content>{t('detail.openExternalHint')}</Tooltip.Content>
          </Tooltip>
        </div>
      </div>
      <div
        ref={frameWrapRef}
        className="min-h-0 flex-1 overflow-hidden rounded-large border border-border bg-surface"
      >
        <iframe
          src={manifest.url}
          title={title}
          className="h-full w-full"
          allow="clipboard-read; clipboard-write; downloads"
        />
      </div>
    </div>
  );
}
