import { type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Соответствие slug → ленивый route-компонент internal-инструмента.
 *
 * Embedded-инструменты (Stirling-PDF и др.) сюда НЕ попадают — они открываются по
 * subdomain через манифест (см. tools-registry). Здесь живут только internal-тулы
 * на HeroUI (calculator, qr-generator и т.п.) — пока ни одного.
 *
 * Чтобы добавить internal-инструмент: создай `src/tools/<slug>.tsx` (default-export)
 * и допиши запись сюда.
 */
const TOOL_COMPONENTS: Record<string, LazyExoticComponent<ComponentType>> = {};

/** Ленивый компонент инструмента по slug (или undefined → «Coming soon»). */
export const getToolComponent = (slug: string): LazyExoticComponent<ComponentType> | undefined =>
  TOOL_COMPONENTS[slug];
