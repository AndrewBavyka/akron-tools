import type { ToolManifest } from '../../types';

export const pdfCompressManifest: ToolManifest = {
  slug: 'pdf-compress',
  category: 'documents',
  names: {
    ru: 'Сжать PDF',
    en: 'Compress PDF',
  },
  descriptions: {
    ru: 'Уменьшает размер PDF-файла без заметной потери качества',
    en: 'Reduces PDF file size with minimal quality loss',
  },
  icon: 'Minimize2',
  tags: ['pdf', 'compress', 'reduce', 'size', 'сжать', 'уменьшить', 'размер'],
  requiresBackend: true,
  isFeatured: true,
  isFavorite: true,
  addedAt: '2026-06-03',
};
