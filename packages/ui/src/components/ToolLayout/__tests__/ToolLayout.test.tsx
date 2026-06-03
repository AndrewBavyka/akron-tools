import { getToolBySlug } from '@browserytools/tools-registry';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import type { ToolLinkProps } from '../../../lib/link';
import { ToolLayout } from '../ToolLayout';

// Простой компонент-ссылка для теста (заменяет TanStack Link).
const TestLink = ({ to, children, className, ...rest }: ToolLinkProps) => (
  <a href={to} className={className} {...rest}>
    {children}
  </a>
);

describe('ToolLayout', () => {
  const manifest = getToolBySlug('pdf-merge');

  it('рендерит шапку, кнопку «назад» и компактные похожие инструменты', () => {
    if (!manifest) throw new Error('manifest pdf-merge not found');

    renderWithI18n(
      <ToolLayout manifest={manifest} linkComponent={TestLink} getCategoryColor={() => '#DC2626'}>
        <div>tool body</div>
      </ToolLayout>,
    );

    // Заголовок инструмента.
    expect(screen.getByRole('heading', { level: 1, name: 'Объединить PDF' })).toBeInTheDocument();
    // Кнопка «назад» (App Store-стиль) вместо хлебных крошек.
    expect(screen.getByRole('button', { name: 'Назад' })).toBeInTheDocument();
    // Контент.
    expect(screen.getByText('tool body')).toBeInTheDocument();
    // Секция похожих инструментов (в категории documents есть другие).
    expect(
      screen.getByRole('heading', { level: 2, name: 'Похожие инструменты' }),
    ).toBeInTheDocument();
    // Ссылка на другой инструмент категории (компактная карточка).
    expect(screen.getByRole('link', { name: 'Разделить PDF' })).toBeInTheDocument();
  });
});
