import type { ToolManifest } from '../types';

/**
 * Агрегатор статических манифестов инструментов.
 *
 * После перехода на drop-in архитектуру реестр наполняется в рантайме из
 * `tools/installed.yml` + `tools/catalog/*` (через API `/api/v1/registry`).
 * Статический список оставлен пустым — заполнится при необходимости (например,
 * для internal-тулов, поставляемых вместе с порталом).
 */
export const allManifests: ToolManifest[] = [];
