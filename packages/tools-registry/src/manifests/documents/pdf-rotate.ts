import type { ToolManifest } from '../../types';

export const pdfRotateManifest: ToolManifest = {
  slug: 'pdf-rotate',
  category: 'documents',
  names: {
    ru: 'Повернуть PDF',
    en: 'Rotate PDF',
  },
  descriptions: {
    ru: 'Поворачивает страницы PDF на нужный угол',
    en: 'Rotates PDF pages by the chosen angle',
  },
  icon: 'RotateCw',
  tags: ['pdf', 'rotate', 'turn', 'orientation', 'повернуть', 'поворот', 'ориентация'],
  requiresBackend: true,
  addedAt: '2026-06-03',
};
