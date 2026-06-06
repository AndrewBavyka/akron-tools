import type { ToolCategory, ToolManifest } from './types';

// Чистые селекторы по массиву инструментов. Реестр приходит из рантайма
// (`/api/v1/registry`), поэтому функции не держат состояние, а принимают tools —
// это упрощает тесты и работу с React-контекстом (см. apps/web RegistryProvider).

/** Видимые инструменты (без скрытых). */
export const getAllTools = (tools: ToolManifest[]): ToolManifest[] =>
  tools.filter((t) => !t.hidden);

/** Инструмент по slug — среди всех (включая скрытые: открываются по прямой ссылке). */
export const getToolBySlug = (tools: ToolManifest[], slug: string): ToolManifest | undefined =>
  tools.find((t) => t.slug === slug);

/** Видимые инструменты выбранной категории. */
export const getToolsByCategory = (tools: ToolManifest[], category: ToolCategory): ToolManifest[] =>
  getAllTools(tools).filter((t) => t.category === category);

/** Категория + количество видимых инструментов в ней. Порядок — по первому появлению. */
export interface CategoryCount {
  category: ToolCategory;
  count: number;
}

export const getCategoriesWithCounts = (tools: ToolManifest[]): CategoryCount[] => {
  const counts = new Map<ToolCategory, number>();
  for (const tool of getAllTools(tools)) {
    counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
  }
  return [...counts.entries()].map(([category, count]) => ({ category, count }));
};

/** Инструменты для витрины «Актуальное» (Featured) на главной. */
export const getFeaturedTools = (tools: ToolManifest[]): ToolManifest[] =>
  getAllTools(tools).filter((t) => t.isFeatured);

/** Инструменты для секции «Наши любимые инструменты». */
export const getFavoriteTools = (tools: ToolManifest[]): ToolManifest[] =>
  getAllTools(tools).filter((t) => t.isFavorite);

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Инструменты, добавленные за последние `days` дней (по `addedAt`), новые — первыми.
 * Без `addedAt` инструмент в «новинки» не попадает. `now` инжектируется для тестов.
 */
export const getRecentTools = (
  tools: ToolManifest[],
  days = 30,
  now: Date = new Date(),
): ToolManifest[] => {
  const threshold = now.getTime() - days * DAY_MS;
  return getAllTools(tools)
    .filter((t) => {
      if (!t.addedAt) return false;
      const added = Date.parse(t.addedAt);
      return !Number.isNaN(added) && added >= threshold;
    })
    .sort((a, b) => Date.parse(b.addedAt ?? '') - Date.parse(a.addedAt ?? ''));
};
