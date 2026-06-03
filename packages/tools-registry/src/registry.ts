import { allManifests } from './manifests';
import type { ToolCategory, ToolManifest } from './types';

/** Все видимые инструменты (без скрытых). */
export const getAllTools = (): ToolManifest[] => allManifests.filter((t) => !t.hidden);

/** Инструмент по slug — ищет среди всех (включая скрытые: их можно открыть по прямой ссылке). */
export const getToolBySlug = (slug: string): ToolManifest | undefined =>
  allManifests.find((t) => t.slug === slug);

/** Видимые инструменты выбранной категории. */
export const getToolsByCategory = (category: ToolCategory): ToolManifest[] =>
  getAllTools().filter((t) => t.category === category);

/** Категория + количество видимых инструментов в ней. Порядок — по первому появлению. */
export interface CategoryCount {
  category: ToolCategory;
  count: number;
}

export const getCategoriesWithCounts = (): CategoryCount[] => {
  const counts = new Map<ToolCategory, number>();
  for (const tool of getAllTools()) {
    counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
  }
  return [...counts.entries()].map(([category, count]) => ({ category, count }));
};

/** Инструменты для витрины «Актуальное» (Featured) на главной. */
export const getFeaturedTools = (): ToolManifest[] => getAllTools().filter((t) => t.isFeatured);

/** Инструменты для секции «Наши любимые инструменты». */
export const getFavoriteTools = (): ToolManifest[] => getAllTools().filter((t) => t.isFavorite);

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Инструменты, добавленные за последние `days` дней (по `addedAt`), новые — первыми.
 * `now` инжектируется для детерминизма в тестах; в рантайме берётся текущая дата.
 */
export const getRecentTools = (days = 30, now: Date = new Date()): ToolManifest[] => {
  const threshold = now.getTime() - days * DAY_MS;
  return getAllTools()
    .filter((t) => {
      const added = Date.parse(t.addedAt);
      return !Number.isNaN(added) && added >= threshold;
    })
    .sort((a, b) => Date.parse(b.addedAt) - Date.parse(a.addedAt));
};
