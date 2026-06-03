import { isTauri } from './detection';

/**
 * Установить заголовок окна. В Tauri — заголовок нативного окна,
 * в браузере — `document.title`.
 */
export const setWindowTitle = async (title: string): Promise<void> => {
  if (!isTauri()) {
    document.title = title;
    return;
  }
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  await getCurrentWindow().setTitle(title);
};
