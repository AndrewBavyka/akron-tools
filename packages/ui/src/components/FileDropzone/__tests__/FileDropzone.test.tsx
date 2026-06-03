import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import { FileDropzone } from '../FileDropzone';

const makeFile = (name: string, size: number, type: string): File => {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('FileDropzone', () => {
  it('рендерит подсказку и input', () => {
    renderWithI18n(<FileDropzone accept={['.pdf']} onFilesSelected={() => {}} />);
    expect(screen.getByText(/Перетащите файл/)).toBeInTheDocument();
    expect(screen.getByLabelText('Выбрать файл')).toBeInTheDocument();
  });

  it('вызывает onFilesSelected для валидного файла', async () => {
    const onFiles = vi.fn();
    renderWithI18n(
      <FileDropzone accept={['.pdf']} maxSize={1024 * 1024} onFilesSelected={onFiles} />,
    );

    const input = screen.getByLabelText('Выбрать файл');
    const file = makeFile('a.pdf', 500, 'application/pdf');
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(onFiles).toHaveBeenCalledTimes(1);
    });
    expect(onFiles.mock.calls[0]?.[0]).toHaveLength(1);
  });

  it('показывает ошибку для слишком большого файла и не зовёт onFilesSelected', async () => {
    const onFiles = vi.fn();
    renderWithI18n(<FileDropzone accept={['.pdf']} maxSize={100} onFilesSelected={onFiles} />);

    const input = screen.getByLabelText('Выбрать файл');
    fireEvent.change(input, {
      target: { files: [makeFile('big.pdf', 5000, 'application/pdf')] },
    });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('показывает индетерминированный прогресс при loading', () => {
    renderWithI18n(<FileDropzone accept={['.pdf']} loading={true} onFilesSelected={() => {}} />);
    expect(screen.getByLabelText('Загрузка')).toBeInTheDocument();
  });
});
