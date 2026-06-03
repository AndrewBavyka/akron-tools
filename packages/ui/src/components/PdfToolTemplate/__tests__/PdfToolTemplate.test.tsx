import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import { PdfToolTemplate, type OptionsFormProps } from '../PdfToolTemplate';

// pdfjs не работает в jsdom (нет canvas/worker) — мокаем, чтобы PdfFilePreview не падал.
vi.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: () => ({
    promise: Promise.resolve({
      getPage: () =>
        Promise.resolve({
          getViewport: () => ({ width: 100, height: 140 }),
          render: () => ({ promise: Promise.resolve() }),
        }),
    }),
  }),
}));
vi.mock('pdfjs-dist/build/pdf.worker.mjs?url', () => ({ default: 'worker.js' }));

interface DemoOptions extends Record<string, unknown> {
  flag: boolean;
}

function DemoForm({ value, onChange }: OptionsFormProps<DemoOptions>) {
  return (
    <button type="button" onClick={() => onChange({ flag: !value.flag })}>
      flag: {String(value.flag)}
    </button>
  );
}

const makePdfFile = (name = 'a.pdf'): File =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], name, { type: 'application/pdf' });

describe('PdfToolTemplate', () => {
  it('рендерит dropzone, при выборе файла показывает форму опций и кнопку запуска', async () => {
    renderWithI18n(
      <PdfToolTemplate<DemoOptions>
        toolSlug="pdf-merge"
        apiBaseUrl="http://localhost:8000"
        upload={{ accept: ['.pdf'], maxFiles: 1 }}
        optionsForm={DemoForm}
        defaultOptions={{ flag: false }}
      />,
    );

    // Dropzone (без ToolLayout — его даёт страница-роут).
    const input = screen.getByLabelText('Выбрать файл');
    expect(input).toBeInTheDocument();

    // Выбираем файл → появляется форма опций + кнопка «Выполнить».
    fireEvent.change(input, { target: { files: [makePdfFile()] } });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /flag:/ })).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Выполнить' })).toBeInTheDocument();
  });
});
