import type { ToolManifest } from '../../types';

export const pdfToJpgManifest: ToolManifest = {
  slug: 'pdf-to-jpg',
  category: 'documents',
  names: {
    ru: 'PDF в JPG',
    en: 'PDF to JPG',
  },
  descriptions: {
    ru: 'Конвертирует страницы PDF в изображения JPG',
    en: 'Converts PDF pages into JPG images',
  },
  icon: 'FileImage',
  tags: ['pdf', 'jpg', 'jpeg', 'image', 'convert', 'конвертация', 'изображение', 'картинка'],
  requiresBackend: true,
  addedAt: '2026-06-03',
};
