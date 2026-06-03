import type { LucideIcon } from 'lucide-react';
import type { CSSProperties } from 'react';

export interface CategoryGlassTileProps {
  /** Резолвленная lucide-иконка инструмента. */
  icon: LucideIcon;
  /** HEX-цвет категории — тон стекла и цвет иконки. */
  color: string;
  /** Размер иконки в px. */
  iconSize: number;
  /** Размерные классы тайла (например, `size-12`). Радиус — 12px (`rounded-medium`). */
  className?: string;
}

/**
 * Стеклянный значок инструмента (liquid-glass, тонированный цветом категории).
 * Статичный материал с неброскими гранями — как app-иконки в macOS (см. утилиту
 * `category-glass`). Цвет категории передаётся через CSS-переменную `--cat-color`.
 */
export function CategoryGlassTile({
  icon: Icon,
  color,
  iconSize,
  className = '',
}: CategoryGlassTileProps) {
  return (
    <span
      style={{ '--cat-color': color } as CSSProperties}
      className={`category-glass flex shrink-0 items-center justify-center rounded-medium ${className}`}
    >
      <Icon size={iconSize} strokeWidth={2} style={{ color }} aria-hidden={true} />
    </span>
  );
}
