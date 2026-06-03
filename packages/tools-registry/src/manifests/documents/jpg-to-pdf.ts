import type { ToolManifest } from '../../types';

export const jpgToPdfManifest: ToolManifest = {
  slug: 'jpg-to-pdf',
  category: 'documents',
  names: {
    ru: 'JPG в PDF',
    en: 'JPG to PDF',
  },
  descriptions: {
    ru: 'Собирает изображения (JPG, PNG, HEIC и др.) в один PDF',
    en: 'Combines images (JPG, PNG, HEIC, etc.) into a single PDF',
  },
  icon: 'Images',
  tags: ['jpg', 'jpeg', 'png', 'heic', 'image', 'pdf', 'конвертация', 'изображение', 'картинка'],
  requiresBackend: true,
  addedAt: '2026-06-03',
};
