import Fuse from 'fuse.js';

import { getAllTools } from './registry';
import { isEmbeddedTool, type SubTool, type ToolManifest } from './types';

/**
 * Результат поиска. Для попадания по subTool возвращаем родительский инструмент
 * вместе с найденным subTool — портал ведёт на `${tool.url}${subTool.path}`.
 */
export interface SearchResult {
  tool: ToolManifest;
  subTool?: SubTool;
}

interface IndexEntry {
  tool: ToolManifest;
  subTool?: SubTool;
  names: { ru: string; en: string };
  descriptions: { ru: string; en: string };
  tags: string[];
}

const FUSE_KEYS = ['names.ru', 'names.en', 'descriptions.ru', 'descriptions.en', 'tags'];

/** Плоский индекс: сам инструмент + по записи на каждый его subTool. */
const buildIndex = (tools: ToolManifest[]): IndexEntry[] => {
  const entries: IndexEntry[] = [];
  for (const tool of getAllTools(tools)) {
    entries.push({
      tool,
      names: tool.names,
      descriptions: tool.descriptions,
      tags: tool.tags,
    });
    if (isEmbeddedTool(tool) && tool.subTools) {
      for (const subTool of tool.subTools) {
        entries.push({
          tool,
          subTool,
          names: subTool.names,
          descriptions: tool.descriptions,
          // Теги самого subTool + родителя — точнее находит конкретную операцию.
          tags: [...(subTool.tags ?? []), ...tool.tags],
        });
      }
    }
  }
  return entries;
};

/**
 * Fuzzy-поиск по названиям/описаниям/тегам (оба языка) + по subTool'ам embedded-приложений.
 * Скрытые инструменты исключаются (getAllTools). Пустой запрос → пустой результат.
 */
export const searchTools = (tools: ToolManifest[], query: string): SearchResult[] => {
  if (!query.trim()) return [];
  const fuse = new Fuse(buildIndex(tools), {
    keys: FUSE_KEYS,
    threshold: 0.3,
    includeScore: true,
    ignoreLocation: true,
  });
  return fuse
    .search(query)
    .map((r) =>
      r.item.subTool ? { tool: r.item.tool, subTool: r.item.subTool } : { tool: r.item.tool },
    );
};
