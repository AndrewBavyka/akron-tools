// Публичный API реестра инструментов.
//
// Реестр приходит из рантайма (`/api/v1/registry`). Селекторы — чистые функции
// над массивом ToolManifest; на фронте их оборачивает RegistryProvider (apps/web).
export type {
  ToolCategory,
  LocalizedString,
  SubTool,
  OpenMode,
  ToolBase,
  EmbeddedTool,
  InternalTool,
  ToolManifest,
} from './types';
export { isEmbeddedTool, isInternalTool } from './types';
export type { CategoryCount } from './registry';
export {
  getAllTools,
  getToolBySlug,
  getToolsByCategory,
  getCategoriesWithCounts,
  getFeaturedTools,
  getFavoriteTools,
  getRecentTools,
} from './registry';
export { searchTools } from './search';
export type { SearchResult } from './search';
