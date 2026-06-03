import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import { PdfPageGrid } from '../PdfPageGrid';

// Мокаем общий рендер-хелпер: pdfjs/canvas в jsdom не работают.
vi.mock('../../../lib/pdfRender', () => ({
  openPdfDocument: () =>
    Promise.resolve({
      numPages: 3,
      getPage: () => Promise.resolve({}),
    }),
  renderPageToCanvas: () => Promise.resolve(),
}));

const makePdfFile = (): File =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'a.pdf', { type: 'application/pdf' });

describe('PdfPageGrid', () => {
  it('рендерит thumbnail на каждую страницу документа', async () => {
    renderWithI18n(<PdfPageGrid file={makePdfFile()} />);

    await waitFor(() => {
      // Номера страниц 1..3 присутствуют.
      expect(screen.getByText('1')).toBeInTheDocument();
    });
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('в selectable-режиме страницы имеют роль checkbox', async () => {
    renderWithI18n(<PdfPageGrid file={makePdfFile()} selectable onSelectionChange={() => {}} />);
    await waitFor(() => {
      expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    });
  });
});
