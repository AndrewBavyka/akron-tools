import { describe, expect, it } from 'vitest';

import {
  allManifests,
  getAllTools,
  getCategoriesWithCounts,
  getRecentTools,
  getToolBySlug,
  getToolsByCategory,
  searchTools,
} from '../src/index';

// После перехода на drop-in архитектуру статический реестр пуст: инструменты
// наполняются в рантайме из tools/installed.yml + catalog (Фаза 5/6). Здесь проверяем
// инварианты registry-функций, не зависящие от наличия конкретных манифестов.

describe('registry (пустой статический реестр)', () => {
  it('allManifests пуст', () => {
    expect(allManifests).toHaveLength(0);
  });

  it('getAllTools исключает скрытые и не падает на пустом реестре', () => {
    const visible = getAllTools();
    expect(visible.every((t) => !t.hidden)).toBe(true);
    expect(visible.length).toBeLessThanOrEqual(allManifests.length);
  });

  it('getToolBySlug возвращает undefined для несуществующего slug', () => {
    expect(getToolBySlug('does-not-exist')).toBeUndefined();
  });

  it('у всех манифестов уникальные slug', () => {
    const slugs = allManifests.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('getToolsByCategory на пустом реестре возвращает пусто', () => {
    expect(getToolsByCategory('documents')).toHaveLength(0);
    expect(getToolsByCategory('video')).toHaveLength(0);
  });

  it('getCategoriesWithCounts не падает на пустом реестре', () => {
    const counts = getCategoriesWithCounts();
    expect(Array.isArray(counts)).toBe(true);
  });

  it('getRecentTools на пустом реестре возвращает пусто', () => {
    const now = new Date('2026-06-10T00:00:00Z');
    expect(getRecentTools(30, now)).toHaveLength(0);
  });
});

describe('searchTools', () => {
  it('пустой запрос → пустой результат', () => {
    expect(searchTools('')).toHaveLength(0);
    expect(searchTools('   ')).toHaveLength(0);
  });

  it('на пустом реестре любой запрос → пустой результат', () => {
    expect(searchTools('merge')).toHaveLength(0);
  });
});
