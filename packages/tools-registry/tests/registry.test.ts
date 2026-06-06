import { describe, expect, it } from 'vitest';

import {
  getAllTools,
  getCategoriesWithCounts,
  getFavoriteTools,
  getFeaturedTools,
  getRecentTools,
  getToolBySlug,
  getToolsByCategory,
  searchTools,
} from '../src/index';
import {
  isEmbeddedTool,
  isInternalTool,
  type EmbeddedTool,
  type InternalTool,
  type ToolManifest,
} from '../src/types';

const embedded: EmbeddedTool = {
  type: 'embedded',
  slug: 'stirling-pdf',
  category: 'documents',
  names: { ru: 'PDF инструменты', en: 'PDF Tools' },
  descriptions: { ru: '60+ операций с PDF', en: '60+ PDF operations' },
  icon: 'FileText',
  tags: ['pdf', 'merge'],
  url: 'http://tools-pdf.localhost',
  openMode: 'navigate',
  isFeatured: true,
  isFavorite: true,
  addedAt: '2026-06-03',
  subTools: [
    {
      slug: 'pdf-watermark',
      path: '/add-watermark',
      names: { ru: 'Водяной знак', en: 'Watermark' },
      tags: ['watermark', 'водяной'],
    },
    { slug: 'pdf-merge', path: '/merge', names: { ru: 'Объединить PDF', en: 'Merge PDF' } },
  ],
};

const internal: InternalTool = {
  type: 'internal',
  slug: 'calculator',
  category: 'utilities',
  names: { ru: 'Калькулятор', en: 'Calculator' },
  descriptions: { ru: 'Считает', en: 'Calculates' },
  icon: 'Calculator',
  tags: ['math', 'калькулятор'],
  addedAt: '2026-06-05',
};

const hidden: InternalTool = {
  type: 'internal',
  slug: 'secret',
  category: 'dev',
  names: { ru: 'Секрет', en: 'Secret' },
  descriptions: { ru: '', en: '' },
  icon: 'FileText',
  tags: [],
  hidden: true,
};

const TOOLS: ToolManifest[] = [embedded, internal, hidden];

describe('type guards', () => {
  it('различают embedded и internal', () => {
    expect(isEmbeddedTool(embedded)).toBe(true);
    expect(isEmbeddedTool(internal)).toBe(false);
    expect(isInternalTool(internal)).toBe(true);
    expect(isInternalTool(embedded)).toBe(false);
  });
});

describe('registry-селекторы', () => {
  it('getAllTools исключает скрытые', () => {
    const visible = getAllTools(TOOLS);
    expect(visible.map((t) => t.slug)).toEqual(['stirling-pdf', 'calculator']);
  });

  it('getToolBySlug находит и скрытые', () => {
    expect(getToolBySlug(TOOLS, 'stirling-pdf')?.names.ru).toBe('PDF инструменты');
    expect(getToolBySlug(TOOLS, 'secret')?.slug).toBe('secret');
    expect(getToolBySlug(TOOLS, 'nope')).toBeUndefined();
  });

  it('getToolsByCategory фильтрует видимые по категории', () => {
    expect(getToolsByCategory(TOOLS, 'documents').map((t) => t.slug)).toEqual(['stirling-pdf']);
    expect(getToolsByCategory(TOOLS, 'video')).toHaveLength(0);
  });

  it('getCategoriesWithCounts считает видимые', () => {
    const counts = getCategoriesWithCounts(TOOLS);
    expect(counts.find((c) => c.category === 'documents')?.count).toBe(1);
    expect(counts.find((c) => c.category === 'utilities')?.count).toBe(1);
    expect(counts.find((c) => c.category === 'dev')).toBeUndefined();
  });

  it('getFeaturedTools / getFavoriteTools', () => {
    expect(getFeaturedTools(TOOLS).map((t) => t.slug)).toEqual(['stirling-pdf']);
    expect(getFavoriteTools(TOOLS).map((t) => t.slug)).toEqual(['stirling-pdf']);
  });

  it('getRecentTools фильтрует по окну и сортирует новые первыми', () => {
    const now = new Date('2026-06-10T00:00:00Z');
    const recent = getRecentTools(TOOLS, 30, now);
    expect(recent.map((t) => t.slug)).toEqual(['calculator', 'stirling-pdf']);

    expect(getRecentTools(TOOLS, 30, new Date('2026-09-01T00:00:00Z'))).toHaveLength(0);
  });
});

describe('searchTools', () => {
  it('пустой запрос → пусто', () => {
    expect(searchTools(TOOLS, '')).toHaveLength(0);
    expect(searchTools(TOOLS, '   ')).toHaveLength(0);
  });

  it('находит по русскому названию', () => {
    const found = searchTools(TOOLS, 'калькулятор');
    expect(found.map((r) => r.tool.slug)).toContain('calculator');
  });

  it('находит subTool по его тегам (en + ru)', () => {
    const byEn = searchTools(TOOLS, 'watermark').find((r) => r.subTool?.slug === 'pdf-watermark');
    expect(byEn?.tool.slug).toBe('stirling-pdf');
    const byRu = searchTools(TOOLS, 'водяной').find((r) => r.subTool?.slug === 'pdf-watermark');
    expect(byRu).toBeDefined();
  });

  it('находит embedded по subTool и возвращает subTool', () => {
    const found = searchTools(TOOLS, 'объединить');
    const hit = found.find((r) => r.subTool?.slug === 'pdf-merge');
    expect(hit).toBeDefined();
    expect(hit?.tool.slug).toBe('stirling-pdf');
    expect(hit?.subTool?.path).toBe('/merge');
  });

  it('скрытые инструменты в поиск не попадают', () => {
    expect(searchTools(TOOLS, 'секрет')).toHaveLength(0);
  });
});
