import { Card, Chip, Typography } from '@heroui/react';
import type { ToolManifest } from '@browserytools/tools-registry';
import { cardVariants } from '@heroui/styles';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import { pickLocalized } from '../../lib/locale';
import type { ToolLinkComponent } from '../../lib/link';

interface ToolCardProps {
  manifest: ToolManifest;
  /** Компонент-ссылка (например, TanStack Router Link). Получает `to`. */
  linkComponent: ToolLinkComponent;
}

/**
 * Кликабельная карточка инструмента.
 *
 * У HeroUI Card нет `onPress`/`isPressable` — кликабельность даём, рендеря ссылку
 * со стилями карточки через `cardVariants().base()` (рекомендованный путь HeroUI v3).
 */
export function ToolCard({ manifest, linkComponent: Link }: ToolCardProps) {
  const { t, i18n } = useTranslation('tools');
  const lng = i18n.language;
  const Icon = resolveIcon(manifest.icon);

  return (
    <Link
      to={`/tools/${manifest.slug}`}
      className={`${cardVariants().base()} block h-full no-underline transition-shadow hover:shadow-md`}
      aria-label={pickLocalized(manifest.names, lng)}
    >
      <Card.Header>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-medium bg-accent-soft text-accent-soft-foreground">
            <Icon className="size-5" aria-hidden={true} />
          </span>
          <Card.Title>
            <span className="flex items-center gap-2">
              {pickLocalized(manifest.names, lng)}
              {manifest.beta ? (
                <Chip color="warning" size="sm">
                  {t('beta')}
                </Chip>
              ) : null}
            </span>
          </Card.Title>
        </div>
      </Card.Header>
      <Card.Content>
        <Typography type="body-sm" color="muted">
          {pickLocalized(manifest.descriptions, lng)}
        </Typography>
      </Card.Content>
    </Link>
  );
}
