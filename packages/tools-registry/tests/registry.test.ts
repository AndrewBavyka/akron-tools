import { describe, expect, it } from 'vitest';

import {
  allManifests,
  getAllTools,
  getCategoriesWithCounts,
  getFavoriteTools,
  getFeaturedTools,
  getRecentTools,
  getToolBySlug,
  getToolsByCategory,
  searchTools,
} from '../src/index';

describe('registry', () => {
  it('содержит документные PDF-инструменты', () => {
    // Все текущие инструменты — в категории documents; список растёт по задачам Phase 2.
    expect(allManifests.length).toBeGreaterThanOrEqual(6);
    expect(allManifests.map((t) => t.slug)).toContain('pdf-merge');
    expect(allManifests.map((t) => t.slug)).toContain('jpg-to-pdf');
  });

  it('getAllTools исключает скрытые инструменты', () => {
    const visible = getAllTools();
    expect(visible.every((t) => !t.hidden)).toBe(true);
    expect(visible.length).toBeLessThanOrEqual(allManifests.length);
  });

  it('getToolBySlug находит инструмент', () => {
    expect(getToolBySlug('pdf-merge')?.names.ru).toBe('Объединить PDF');
    expect(getToolBySlug('does-not-exist')).toBeUndefined();
  });

  it('у всех манифестов уникальные slug', () => {
    const slugs = allManifests.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('getToolsByCategory возвращает инструменты категории', () => {
    const docs = getToolsByCategory('documents');
    const expectedDocs = allManifests.filter((t) => t.category === 'documents' && !t.hidden).length;
    expect(docs.length).toBe(expectedDocs);
    expect(docs.every((t) => t.category === 'documents')).toBe(true);
    expect(getToolsByCategory('video')).toHaveLength(0);
  });

  it('getCategoriesWithCounts считает инструменты по категориям', () => {
    const counts = getCategoriesWithCounts();
    const documents = counts.find((c) => c.category === 'documents');
    const expectedDocs = allManifests.filter((t) => t.category === 'documents' && !t.hidden).length;
    expect(documents?.count).toBe(expectedDocs);
  });
});

describe('подборки для главной', () => {
  it('getFeaturedTools отдаёт только помеченные isFeatured', () => {
    const featured = getFeaturedTools();
    expect(featured.length).toBeGreaterThan(0);
    expect(featured.every((t) => t.isFeatured)).toBe(true);
    expect(featured.map((t) => t.slug)).toContain('pdf-compress');
  });

  it('getFavoriteTools отдаёт только помеченные isFavorite', () => {
    const favorites = getFavoriteTools();
    expect(favorites.length).toBeGreaterThan(0);
    expect(favorites.every((t) => t.isFavorite)).toBe(true);
    expect(favorites.map((t) => t.slug)).toEqual(
      expect.arrayContaining(['pdf-compress', 'pdf-merge']),
    );
  });

  it('getRecentTools фильтрует по окну дней и сортирует новые первыми', () => {
    const now = new Date('2026-06-10T00:00:00Z');
    const recent = getRecentTools(30, now);
    // Все текущие инструменты добавлены 2026-06-03 → попадают в окно 30 дней.
    expect(recent.length).toBe(getAllTools().length);

    // Инструмент старше окна — исключается.
    const stale = getRecentTools(30, new Date('2026-08-01T00:00:00Z'));
    expect(stale).toHaveLength(0);

    // Сортировка по убыванию даты добавления.
    const dates = recent.map((t) => Date.parse(t.addedAt));
    const sorted = [...dates].sort((a, b) => b - a);
    expect(dates).toEqual(sorted);
  });
});

describe('searchTools', () => {
  it('пустой запрос → пустой результат', () => {
    expect(searchTools('')).toHaveLength(0);
    expect(searchTools('   ')).toHaveLength(0);
  });

  it('находит по русскому названию', () => {
    const found = searchTools('объединить');
    expect(found.map((t) => t.slug)).toContain('pdf-merge');
  });

  it('находит по английскому названию', () => {
    const found = searchTools('merge');
    expect(found.map((t) => t.slug)).toContain('pdf-merge');
  });

  it('находит по тегу', () => {
    const found = searchTools('сжать');
    expect(found.map((t) => t.slug)).toContain('pdf-compress');
  });

  it('терпит опечатки (fuzzy)', () => {
    const found = searchTools('compres');
    expect(found.map((t) => t.slug)).toContain('pdf-compress');
  });
});
