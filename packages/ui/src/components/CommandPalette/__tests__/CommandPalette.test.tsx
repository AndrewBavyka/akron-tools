import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { mockTools } from '../../../../tests/manifest';
import { renderWithI18n } from '../../../../tests/render';
import { CommandPalette } from '../CommandPalette';

describe('CommandPalette', () => {
  it('закрытая палитра не показывает список', () => {
    renderWithI18n(
      <CommandPalette
        isOpen={false}
        onOpenChange={() => {}}
        tools={mockTools}
        onSelect={() => {}}
      />,
    );
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('открытая палитра показывает инструменты и фильтрует по запросу', async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <CommandPalette
        isOpen={true}
        onOpenChange={() => {}}
        tools={mockTools}
        onSelect={() => {}}
      />,
    );

    // При пустом запросе показаны все инструменты.
    expect(screen.getByText('Тестовый инструмент')).toBeInTheDocument();

    const input = screen.getByRole('searchbox');
    await user.type(input, 'PDF');

    // Запрос «PDF» матчит embedded-инструмент (имя/тег) — internal «Тестовый» уходит.
    await waitFor(() => {
      expect(screen.getAllByText('PDF инструменты').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Тестовый инструмент')).not.toBeInTheDocument();
  });

  it('поиск находит subTool embedded-приложения', async () => {
    const user = userEvent.setup();
    renderWithI18n(
      <CommandPalette
        isOpen={true}
        onOpenChange={() => {}}
        tools={mockTools}
        onSelect={() => {}}
      />,
    );
    await user.type(screen.getByRole('searchbox'), 'объединить');
    await waitFor(() => {
      expect(screen.getByText('Объединить PDF')).toBeInTheDocument();
    });
  });

  it('выбор инструмента вызывает onSelect (с tool) и закрытие', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onOpenChange = vi.fn();
    renderWithI18n(
      <CommandPalette
        isOpen={true}
        onOpenChange={onOpenChange}
        tools={mockTools}
        onSelect={onSelect}
      />,
    );

    await user.click(screen.getByText('Тестовый инструмент'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ slug: 'sample-tool' }),
      undefined,
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
