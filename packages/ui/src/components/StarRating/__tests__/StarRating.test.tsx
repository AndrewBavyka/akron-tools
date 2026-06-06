import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import { StarRating } from '../StarRating';

describe('StarRating', () => {
  it('read-only режим показывает рейтинг как img с aria-label', () => {
    renderWithI18n(<StarRating value={4.3} readOnly />);
    expect(screen.getByRole('img', { name: '4.3 из 5' })).toBeInTheDocument();
  });

  it('интерактивный режим: клик по звезде вызывает onChange с номером', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithI18n(<StarRating value={0} onChange={onChange} label="Ваша оценка" />);

    await user.click(screen.getByRole('button', { name: '4 из 5' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('без onChange ведёт себя как read-only', () => {
    renderWithI18n(<StarRating value={2} />);
    expect(screen.getByRole('img', { name: '2 из 5' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
