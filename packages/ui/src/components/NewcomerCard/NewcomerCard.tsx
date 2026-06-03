import type { ToolManifest } from '@browserytools/tools-registry';
import { cardVariants } from '@heroui/styles';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import type { ToolLinkComponent } from '../../lib/link';
import { pickLocalized } from '../../lib/locale';
import { CategoryGlassTile } from '../CategoryGlassTile';

export interface NewcomerCardProps {
  manifest: ToolManifest;
  /** Локализованное название категории. */
  categoryLabel: string;
  /** HEX-цвет категории. */
  color: string;
  /** Компонент-ссылка приложения. */
  linkComponent: ToolLinkComponent;
}

/**
 * Маленькая карточка секции «Новинки месяца» (4 в ряд).
 *
 * Непрозрачная (текст не должен «плыть» — без liquid-glass на самой карточке),
 * кликабельная через `linkComponent` со стилями `cardVariants().base()`. Крупный значок
 * инструмента — статичная стеклянная подложка `CategoryGlassTile` (как app-иконка).
 */
export function NewcomerCard({
  manifest,
  categoryLabel,
  color,
  linkComponent: Link,
}: NewcomerCardProps) {
  const { i18n } = useTranslation();
  const name = pickLocalized(manifest.names, i18n.language);
  const Icon = resolveIcon(manifest.icon);

  return (
    <Link
      to={`/tools/${manifest.slug}`}
      aria-label={name}
      className={`${cardVariants().base()} block gap-0 rounded-large border border-border bg-surface p-3 no-underline transition-colors duration-150 hover:bg-surface-secondary`}
    >
      <CategoryGlassTile icon={Icon} color={color} iconSize={24} className="size-12" />
      <span className="mt-2 block truncate text-xs font-medium">{name}</span>
      <span className="block truncate text-[10px] text-muted">{categoryLabel}</span>
    </Link>
  );
}
