import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import { CommandPalette } from '../CommandPalette';

// CommandPalette берёт инструменты напрямую из реестра (getAllTools/searchTools).
// После перехода на drop-in архитектуру статический реестр пуст (наполняется в
// рантайме, Фаза 5/6), поэтому проверяем открытие/закрытие и пустое состояние.
describe('CommandPalette', () => {
  it('закрытая палитра не показывает список', () => {
    renderWithI18n(<CommandPalette isOpen={false} onOpenChange={() => {}} onSelect={() => {}} />);
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('открытая палитра показывает поле поиска', () => {
    renderWithI18n(<CommandPalette isOpen={true} onOpenChange={() => {}} onSelect={() => {}} />);
    expect(screen.getByRole('searchbox')).toBeInTheDocument();
  });

  it('на пустом реестре показывает «ничего не найдено»', () => {
    renderWithI18n(<CommandPalette isOpen={true} onOpenChange={() => {}} onSelect={() => {}} />);
    expect(screen.getByText('Ничего не найдено')).toBeInTheDocument();
  });
});
