import type { ToolCategory } from '@browserytools/tools-registry';

/**
 * Палитра категорий: единый источник цвета и иконки для всего UI
 * (цветная иконка в сайдбаре, подложка под иконкой в карточках/строках, заголовки секций).
 *
 * Цвет (HEX) одинаков в светлой и тёмной темах — меняется только альфа фоновой подложки
 * (`/10` в light, `/15` в dark), это решается на месте применения.
 *
 * `icon` — имя lucide-иконки, резолвится через `resolveIcon` из `@browserytools/ui`
 * (имена должны присутствовать в его реестре `packages/ui/src/lib/icons.ts`).
 */
export interface CategoryMeta {
  /** HEX-цвет категории (одинаковый в обеих темах). */
  color: string;
  /** Имя lucide-иконки для `resolveIcon`. */
  icon: string;
}

export const CATEGORY_META: Record<ToolCategory, CategoryMeta> = {
  documents: { color: '#DC2626', icon: 'Files' },
  images: { color: '#DC2626', icon: 'Image' },
  video: { color: '#DB2777', icon: 'Video' },
  audio: { color: '#DB2777', icon: 'Headphones' },
  text: { color: '#D97706', icon: 'CaseSensitive' },
  data: { color: '#2563EB', icon: 'Database' },
  dev: { color: '#4F46E5', icon: 'Code' },
  design: { color: '#DB2777', icon: 'Palette' },
  math: { color: '#059669', icon: 'Calculator' },
  productivity: { color: '#0891B2', icon: 'ListChecks' },
  ai: { color: '#7C3AED', icon: 'Sparkles' },
  utilities: { color: '#0891B2', icon: 'Wrench' },
};

/** Цвет категории (HEX). */
export const getCategoryColor = (category: ToolCategory): string => CATEGORY_META[category].color;

/** Имя lucide-иконки категории (для `resolveIcon`). */
export const getCategoryIcon = (category: ToolCategory): string => CATEGORY_META[category].icon;
