import type { EmbeddedTool, InternalTool, ToolManifest } from '@browserytools/tools-registry';

/**
 * Мок-манифесты для тестов UI-компонентов (ToolCard/ToolLayout/CommandPalette и т.п.).
 *
 * Реестр приходит из рантайма; компонентные тесты используют самодостаточные
 * фикстуры — не зависят от наполнения реестра.
 */
export const mockManifest: InternalTool = {
  type: 'internal',
  slug: 'sample-tool',
  category: 'documents',
  names: { ru: 'Тестовый инструмент', en: 'Sample Tool' },
  descriptions: { ru: 'Описание инструмента', en: 'Tool description' },
  icon: 'FileText',
  tags: ['sample', 'тест'],
  isFeatured: true,
  isFavorite: true,
  addedAt: '2026-06-03',
};

export const mockEmbedded: EmbeddedTool = {
  type: 'embedded',
  slug: 'pdf-tools',
  category: 'documents',
  names: { ru: 'PDF инструменты', en: 'PDF Tools' },
  descriptions: { ru: 'Операции с PDF', en: 'PDF operations' },
  icon: 'FileText',
  tags: ['pdf'],
  url: 'http://tools-pdf.localhost',
  openMode: 'navigate',
  subTools: [
    { slug: 'pdf-merge', path: '/merge', names: { ru: 'Объединить PDF', en: 'Merge PDF' } },
  ],
};

export const mockTools: ToolManifest[] = [mockManifest, mockEmbedded];
