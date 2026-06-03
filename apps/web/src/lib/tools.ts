import { lazy, type ComponentType, type LazyExoticComponent } from 'react';

/**
 * Соответствие slug → ленивый route-компонент инструмента.
 *
 * Чтобы добавить инструмент: создай `src/tools/<slug>.tsx` (default-export) и допиши
 * запись сюда. Инструменты без записи рендерятся как «Coming soon» (см. tools/$slug.tsx).
 */
const TOOL_COMPONENTS: Record<string, LazyExoticComponent<ComponentType>> = {
  'pdf-merge': lazy(() => import('@/tools/pdf-merge')),
  'pdf-split': lazy(() => import('@/tools/pdf-split')),
  'pdf-compress': lazy(() => import('@/tools/pdf-compress')),
  'pdf-rotate': lazy(() => import('@/tools/pdf-rotate')),
  'pdf-to-jpg': lazy(() => import('@/tools/pdf-to-jpg')),
  'jpg-to-pdf': lazy(() => import('@/tools/jpg-to-pdf')),
};

/** Ленивый компонент инструмента по slug (или undefined → «Coming soon»). */
export const getToolComponent = (slug: string): LazyExoticComponent<ComponentType> | undefined =>
  TOOL_COMPONENTS[slug];
