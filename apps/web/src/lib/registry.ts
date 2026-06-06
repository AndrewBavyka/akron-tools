import type { ToolManifest } from '@browserytools/tools-registry';
import { z } from 'zod';

import { apiFetch } from './api';

// Схема ответа /api/v1/registry. Реестр приходит из рантайма (generate.py →
// registry.json → API). Валидируем zod'ом, чтобы битый ответ не ронял портал.

const localized = z.object({ ru: z.string(), en: z.string() }).partial().catchall(z.string());

const subTool = z.object({
  slug: z.string(),
  path: z.string().default('/'),
  names: localized.default({}),
  tags: z.array(z.string()).optional(),
});

const base = {
  slug: z.string(),
  category: z.string(),
  names: localized.default({}),
  descriptions: localized.default({}),
  longDescriptions: localized.optional(),
  icon: z.string().default('FileText'),
  tags: z.array(z.string()).default([]),
  screenshots: z.array(z.string()).optional(),
  beta: z.boolean().optional(),
  hidden: z.boolean().optional(),
  isFeatured: z.boolean().optional(),
  isFavorite: z.boolean().optional(),
  addedAt: z.string().optional(),
};

const embeddedTool = z.object({
  ...base,
  type: z.literal('embedded'),
  url: z.string(),
  openMode: z.enum(['navigate', 'newtab', 'iframe']).default('navigate'),
  subTools: z.array(subTool).optional(),
});

const internalTool = z.object({ ...base, type: z.literal('internal') });

const registrySchema = z.object({
  tools: z.array(z.discriminatedUnion('type', [embeddedTool, internalTool])).default([]),
});

/** Загрузить и провалидировать реестр инструментов из API. */
export async function fetchRegistry(): Promise<ToolManifest[]> {
  const res = await apiFetch('/api/v1/registry');
  if (!res.ok) throw new Error(`registry: HTTP ${res.status}`);
  const json: unknown = await res.json();
  // Приводим к ToolManifest: zod-схема структурно совпадает с union из tools-registry.
  return registrySchema.parse(json).tools as ToolManifest[];
}
