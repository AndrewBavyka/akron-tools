import { renderHook } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { describe, expect, it } from 'vitest';

import i18n from '../../../../tests/i18n';
import { useFileValidation } from '../useFileValidation';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <I18nextProvider i18n={i18n}>{children}</I18nextProvider>
);

const makeFile = (name: string, size: number, type = 'application/pdf'): File => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('useFileValidation', () => {
  it('пропускает валидный файл', () => {
    const { result } = renderHook(
      () => useFileValidation({ accept: ['.pdf'], maxSize: 1000, maxFiles: 1 }),
      { wrapper },
    );
    const res = result.current([makeFile('a.pdf', 500)]);
    expect(res.error).toBeUndefined();
    expect(res.valid).toHaveLength(1);
  });

  it('отклоняет слишком большой файл', () => {
    const { result } = renderHook(
      () => useFileValidation({ accept: ['.pdf'], maxSize: 1000, maxFiles: 1 }),
      { wrapper },
    );
    const res = result.current([makeFile('a.pdf', 5000)]);
    expect(res.error).toBeTruthy();
    expect(res.valid).toHaveLength(0);
  });

  it('отклоняет неверный тип', () => {
    const { result } = renderHook(
      () => useFileValidation({ accept: ['.pdf'], maxSize: 1000, maxFiles: 1 }),
      { wrapper },
    );
    const res = result.current([makeFile('a.docx', 100, 'application/msword')]);
    expect(res.error).toBeTruthy();
  });

  it('отклоняет слишком много файлов', () => {
    const { result } = renderHook(
      () => useFileValidation({ accept: ['.pdf'], maxSize: 1000, maxFiles: 1 }),
      { wrapper },
    );
    const res = result.current([makeFile('a.pdf', 100), makeFile('b.pdf', 100)]);
    expect(res.error).toBeTruthy();
  });
});
