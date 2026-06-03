import type { ToolManifest } from '@browserytools/tools-registry';
import { Chip, Typography } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import { pickLocalized } from '../../lib/locale';
import { CategoryGlassTile } from '../CategoryGlassTile';

interface ToolHeaderProps {
  manifest: ToolManifest;
  /** HEX-цвет категории (для крупного значка). */
  color: string;
  /** Локализованное название категории (подпись под названием). */
  categoryLabel: string;
}

/**
 * Шапка страницы инструмента в стиле App Store: крупный стеклянный значок слева,
 * справа — название (+ beta), категория и описание.
 */
export function ToolHeader({ manifest, color, categoryLabel }: ToolHeaderProps) {
  const { t, i18n } = useTranslation('tools');
  const lng = i18n.language;
  const description = manifest.longDescriptions
    ? pickLocalized(manifest.longDescriptions, lng)
    : pickLocalized(manifest.descriptions, lng);
  const Icon = resolveIcon(manifest.icon);

  return (
    <header>
      {/* Идентичность: значок + название + категория (выровнены по центру). */}
      <div className="flex items-center gap-4">
        <CategoryGlassTile icon={Icon} color={color} iconSize={34} className="size-16" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Typography.Heading level={1} className="text-2xl font-medium">
              {pickLocalized(manifest.names, lng)}
            </Typography.Heading>
            {manifest.beta ? (
              <Chip color="warning" size="sm">
                {t('beta')}
              </Chip>
            ) : null}
          </div>
          <Typography type="body-sm" color="muted">
            {categoryLabel}
          </Typography>
        </div>
      </div>
      {/* Описание — отдельным блоком на всю ширину под идентичностью. */}
      <Typography type="body" color="muted" className="mt-3 max-w-2xl">
        {description}
      </Typography>
    </header>
  );
}
