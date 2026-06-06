import type { ToolManifest } from '@browserytools/tools-registry';

/**
 * Мок-манифест для тестов UI-компонентов (ToolCard/ToolLayout/ToolListRow и т.п.).
 *
 * Раньше тесты брали реальные PDF-манифесты из реестра. После перехода на drop-in
 * архитектуру статический реестр пуст, поэтому компонентные тесты используют этот
 * самодостаточный фикстур — он не зависит от наполнения реестра.
 */
export const mockManifest: ToolManifest = {
  slug: 'sample-tool',
  category: 'documents',
  names: { ru: 'Тестовый инструмент', en: 'Sample Tool' },
  descriptions: { ru: 'Описание инструмента', en: 'Tool description' },
  icon: 'FileText',
  tags: ['sample', 'тест'],
  requiresBackend: false,
  isFeatured: true,
  isFavorite: true,
  addedAt: '2026-06-03',
};
