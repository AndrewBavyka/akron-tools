import { afterEach, describe, expect, it, vi } from 'vitest';

import { openFile, saveFile } from './files';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('saveFile (браузерный fallback)', () => {
  it('создаёт <a download> и кликает по нему', async () => {
    const click = vi.fn();
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });

    const realCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = realCreateElement(tag);
      if (tag === 'a') el.click = click;
      return el;
    });

    await saveFile({ blob: new Blob(['hello']), defaultName: 'hello.txt' });

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
  });
});

describe('openFile (браузерный fallback)', () => {
  it('создаёт скрытый input[type=file] и резолвит выбранный файл', async () => {
    const file = new File(['x'], 'pick.png');
    const realCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      const el = realCreateElement(tag);
      if (tag === 'input') {
        const input = el as HTMLInputElement;
        // Эмулируем выбор файла: клик сразу вызывает change с files.
        input.click = () => {
          Object.defineProperty(input, 'files', {
            value: [file],
            configurable: true,
          });
          input.dispatchEvent(new Event('change'));
        };
      }
      return el;
    });

    await expect(openFile(['.png'])).resolves.toBe(file);
  });
});
