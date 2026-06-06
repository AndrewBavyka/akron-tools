import { isEmbeddedTool, type SubTool, type ToolManifest } from '@browserytools/tools-registry';

/**
 * Куда вести при открытии инструмента.
 *  - internal-тулы и embedded с openMode=iframe → SPA-роут портала `/tools/{slug}`
 *    (страница сама решает: рендерить компонент или <iframe>);
 *  - embedded navigate/newtab → внешний URL приложения (в этой/новой вкладке);
 *  - выбор subTool → внешний URL + путь операции (`${url}${path}`).
 */
export type OpenTarget =
  | { kind: 'route'; slug: string }
  | { kind: 'external'; url: string; newTab: boolean };

export function resolveOpenTarget(tool: ToolManifest, subTool?: SubTool): OpenTarget {
  if (isEmbeddedTool(tool)) {
    if (subTool) {
      return { kind: 'external', url: `${tool.url}${subTool.path}`, newTab: true };
    }
    if (tool.openMode === 'navigate') return { kind: 'external', url: tool.url, newTab: false };
    if (tool.openMode === 'newtab') return { kind: 'external', url: tool.url, newTab: true };
    // iframe — встраиваем на странице портала.
    return { kind: 'route', slug: tool.slug };
  }
  return { kind: 'route', slug: tool.slug };
}

/** Открыть внешний URL (используется для embedded navigate/newtab и subTools). */
export function openExternal(url: string, newTab: boolean): void {
  if (typeof window === 'undefined') return;
  if (newTab) {
    window.open(url, '_blank', 'noopener,noreferrer');
  } else {
    window.location.href = url;
  }
}
