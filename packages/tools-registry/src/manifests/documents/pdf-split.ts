import type { ToolManifest } from '../../types';

export const pdfSplitManifest: ToolManifest = {
  slug: 'pdf-split',
  category: 'documents',
  names: {
    ru: 'Разделить PDF',
    en: 'Split PDF',
  },
  descriptions: {
    ru: 'Делит PDF на части или извлекает отдельные страницы',
    en: 'Splits a PDF into parts or extracts individual pages',
  },
  icon: 'SplitSquareVertical',
  tags: ['pdf', 'split', 'extract', 'pages', 'разделить', 'разбить', 'страницы'],
  requiresBackend: true,
  isFavorite: true,
  addedAt: '2026-06-03',
};
