import type { ToolManifest } from '@browserytools/tools-registry';
import { buttonVariants } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import type { ToolLinkComponent } from '../../lib/link';
import { pickLocalized } from '../../lib/locale';
import { CategoryGlassTile } from '../CategoryGlassTile';

export interface ToolListRowProps {
  manifest: ToolManifest;
  /** Локализованное название категории (для подписи под названием инструмента). */
  categoryLabel: string;
  /** HEX-цвет категории — для иконки и её подложки. */
  color: string;
  /** Локализованная подпись кнопки («Открыть»). */
  openLabel: string;
  /** Компонент-ссылка приложения. */
  linkComponent: ToolLinkComponent;
}

/**
 * Строка списка «Наши любимые инструменты»: крупный стеклянный значок инструмента,
 * название + категория, и pill-кнопка «Открыть».
 *
 * Кнопка — это `linkComponent` со стилями `buttonVariants()` (у HeroUI Button нет
 * `color`/`radius`/`flat` из v2; pill даём через `rounded-full`). Значок инструмента —
 * статичная стеклянная подложка `CategoryGlassTile` (liquid-glass, как app-иконка).
 */
export function ToolListRow({
  manifest,
  categoryLabel,
  color,
  openLabel,
  linkComponent: Link,
}: ToolListRowProps) {
  const { i18n } = useTranslation();
  const name = pickLocalized(manifest.names, i18n.language);
  const Icon = resolveIcon(manifest.icon);

  return (
    <div className="flex items-center gap-3 py-2.5">
      <CategoryGlassTile icon={Icon} color={color} iconSize={26} className="size-12" />
      <div className="min-w-0 flex-1">
        <span className="block truncate text-[13px] leading-tight font-medium">{name}</span>
        <span className="block truncate text-[11px] text-muted">{categoryLabel}</span>
      </div>
      <Link
        to={`/tools/${manifest.slug}`}
        aria-label={`${openLabel}: ${name}`}
        className={`${buttonVariants({ size: 'sm', variant: 'secondary' })} shrink-0 rounded-full no-underline`}
      >
        {openLabel}
      </Link>
    </div>
  );
}
