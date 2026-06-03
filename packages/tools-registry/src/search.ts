import Fuse from 'fuse.js';

import { getAllTools } from './registry';
import type { ToolManifest } from './types';

// Fuzzy-поиск по названиям/описаниям/тегам на обоих языках.
// Скрытые инструменты в поиск не попадают (getAllTools их отфильтровывает).
const fuse = new Fuse(getAllTools(), {
  keys: ['names.ru', 'names.en', 'descriptions.ru', 'descriptions.en', 'tags'],
  threshold: 0.3,
  includeScore: true,
  ignoreLocation: true,
});

/** Поиск инструментов по строке запроса. Пустой запрос → пустой результат. */
export const searchTools = (query: string): ToolManifest[] => {
  if (!query.trim()) return [];
  return fuse.search(query).map((r) => r.item);
};
