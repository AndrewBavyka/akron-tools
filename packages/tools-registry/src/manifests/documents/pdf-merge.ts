import type { ToolManifest } from '../../types';

export const pdfMergeManifest: ToolManifest = {
  slug: 'pdf-merge',
  category: 'documents',
  names: {
    ru: 'Объединить PDF',
    en: 'Merge PDF',
  },
  descriptions: {
    ru: 'Соединяет несколько PDF-файлов в один',
    en: 'Combines multiple PDF files into one',
  },
  icon: 'Combine',
  tags: ['pdf', 'merge', 'combine', 'объединить', 'слить', 'соединить'],
  requiresBackend: true,
  isFeatured: true,
  isFavorite: true,
  addedAt: '2026-06-03',
};
