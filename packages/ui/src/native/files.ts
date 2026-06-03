import { isTauri } from './detection';

export interface FileFilter {
  name: string;
  extensions: string[];
}

export interface SaveFileOptions {
  blob: Blob;
  defaultName: string;
  filters?: FileFilter[];
}

/**
 * Сохранение файла. В Tauri — нативный диалог + запись на диск,
 * в браузере — обычная загрузка через `<a download>`.
 */
export const saveFile = async (opts: SaveFileOptions): Promise<void> => {
  if (isTauri()) {
    const [{ save }, { writeFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);
    const dialogOptions: { defaultPath: string; filters?: FileFilter[] } = {
      defaultPath: opts.defaultName,
    };
    if (opts.filters && opts.filters.length > 0) {
      dialogOptions.filters = opts.filters;
    }
    const path = await save(dialogOptions);
    if (!path) return; // пользователь отменил
    const bytes = new Uint8Array(await opts.blob.arrayBuffer());
    await writeFile(path, bytes);
    return;
  }

  // Браузерный fallback.
  const url = URL.createObjectURL(opts.blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = opts.defaultName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
};

/**
 * Открытие одного файла. В Tauri — нативный диалог + чтение с диска,
 * в браузере — скрытый `<input type="file">`. `accept` — список расширений
 * (с точкой или без), например `['.pdf', 'png']`.
 */
export const openFile = async (accept: string[]): Promise<File | null> => {
  const extensions = accept.map((value) => value.replace(/^\./, '')).filter(Boolean);

  if (isTauri()) {
    const [{ open }, { readFile }] = await Promise.all([
      import('@tauri-apps/plugin-dialog'),
      import('@tauri-apps/plugin-fs'),
    ]);
    const openOptions: { multiple: false; directory: false; filters?: FileFilter[] } = {
      multiple: false,
      directory: false,
    };
    if (extensions.length > 0) {
      openOptions.filters = [{ name: 'Files', extensions }];
    }
    const selected = await open(openOptions);
    if (selected === null || Array.isArray(selected)) return null;
    const bytes = await readFile(selected);
    const name = selected.split(/[\\/]/).pop() ?? 'file';
    return new File([bytes], name);
  }

  // Браузерный fallback.
  return new Promise<File | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    if (accept.length > 0) input.accept = accept.join(',');
    input.addEventListener('change', () => resolve(input.files?.[0] ?? null));
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
};
