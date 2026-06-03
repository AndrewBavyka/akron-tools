import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import { CommandPalette } from '../CommandPalette';

describe('CommandPalette', () => {
  it('закрытая палитра не показывает список', () => {
    renderWithI18n(<CommandPalette isOpen={false} onOpenChange={() => {}} onSelect={() => {}} />);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('открытая палитра показывает инструменты и фильтрует по запросу', async () => {
    const user = userEvent.setup();
    renderWithI18n(<CommandPalette isOpen={true} onOpenChange={() => {}} onSelect={() => {}} />);

    // При пустом запросе показаны все инструменты.
    expect(screen.getByText('Объединить PDF')).toBeInTheDocument();

    const input = screen.getByRole('searchbox');
    await user.type(input, 'сжать');

    await waitFor(() => {
      expect(screen.getByText('Сжать PDF')).toBeInTheDocument();
    });
  });

  it('выбор инструмента вызывает onSelect и закрытие', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    renderWithI18n(
      <CommandPalette isOpen={true} onOpenChange={onOpenChange} onSelect={onSelect} />,
    );

    await user.click(screen.getByText('Объединить PDF'));

    expect(onSelect).toHaveBeenCalledWith('pdf-merge');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
