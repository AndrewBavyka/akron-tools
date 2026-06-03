import { cardVariants } from '@heroui/styles';
import type { LucideIcon } from 'lucide-react';

import type { ToolLinkComponent } from '../../lib/link';

export interface FeaturedCardProps {
  /** Надзаголовок-«киккер» (например, «Наш фаворит недели»). Уже локализован. */
  kicker: string;
  /** Заголовок витрины (название инструмента/категории). Уже локализован. */
  title: string;
  /** Подзаголовок (описание). Уже локализован. */
  subtitle: string;
  /** Резолвленная lucide-иконка для декоративного круга. */
  icon: LucideIcon;
  /** Куда ведёт карточка (`/tools/...` или `/categories/...`). */
  to: string;
  /** Компонент-ссылка приложения (router-агностичность UI-kit). */
  linkComponent: ToolLinkComponent;
  /** Tailwind-классы градиента, напр. `bg-linear-to-br from-indigo-950 to-indigo-600`. */
  gradientClassName: string;
  /** Тон для kicker/subtitle поверх градиента, напр. `text-indigo-200`. По умолчанию белый с прозрачностью. */
  toneClassName?: string;
  /** HEX-цвет «отсвета» карточки на фон (bloom), напр. `#6366f1` под индиго-градиент. */
  glowColor: string;
}

/**
 * Большая Featured-карточка витрины «Актуальное» (в стиле macOS App Store).
 *
 * Кликабельность — через переданный `linkComponent` со стилями `cardVariants().base()`
 * (у HeroUI Card нет `onPress`/`isPressable`). Базовый слот карточки не задаёт фон —
 * поэтому градиент-подложка показывается поверх; внутренние радиусы/паддинги задаём утилитами.
 *
 * Декоративный круг использует глобальную утилиту `liquid-glass` (определена в apps/web):
 * «линза» поверх градиента с подсветкой по верхней грани.
 */
export function FeaturedCard({
  kicker,
  title,
  subtitle,
  icon: Icon,
  to,
  linkComponent: Link,
  gradientClassName,
  toneClassName = 'text-white/70',
  glowColor,
}: FeaturedCardProps) {
  return (
    <Link
      to={to}
      aria-label={title}
      // Цветной «отсвет» на фон (bloom) + лёгкая опорная тень. Через inline-стиль (цвет
      // динамический) — надёжно перекрывает базовую тень cardVariants без гонки слоёв.
      style={{
        boxShadow: `0 14px 48px -16px color-mix(in oklab, ${glowColor} 38%, transparent), 0 4px 12px -6px rgb(0 0 0 / 0.18)`,
      }}
      className={`${cardVariants().base()} motion-transform group relative block min-h-[180px] overflow-hidden rounded-large p-5 text-white no-underline transition-transform duration-150 hover:scale-[1.01] focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none ${gradientClassName}`}
    >
      {/* Specular highlight — лёгкий блик от источника света сверху-слева, смещается на hover. */}
      <div aria-hidden={true} className="pointer-events-none absolute inset-0 opacity-40">
        <div className="motion-transform absolute top-0 left-0 h-1/2 w-1/2 bg-radial from-white/30 to-transparent transition-transform duration-150 group-hover:translate-x-1" />
      </div>

      {/* Контент */}
      <div className="relative z-10 flex h-full flex-col">
        <span className={`text-[10px] tracking-wider uppercase ${toneClassName}`}>{kicker}</span>
        <span className="mt-1 text-lg leading-tight font-medium text-white">{title}</span>
        <span className={`mt-1 max-w-[80%] text-xs ${toneClassName}`}>{subtitle}</span>
      </div>

      {/* Декоративная «линза» — liquid-glass круг с иконкой. */}
      <div
        aria-hidden={true}
        className="liquid-glass absolute -right-3 -bottom-3 flex size-25 items-center justify-center rounded-full bg-white/8"
      >
        <Icon size={48} strokeWidth={1.5} className="text-white" />
      </div>
    </Link>
  );
}
