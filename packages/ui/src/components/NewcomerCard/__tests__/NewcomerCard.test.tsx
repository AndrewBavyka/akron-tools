import { getToolBySlug } from '@browserytools/tools-registry';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import type { ToolLinkProps } from '../../../lib/link';
import { NewcomerCard } from '../NewcomerCard';

const TestLink = ({ to, children, className, ...rest }: ToolLinkProps) => (
  <a href={to} className={className} {...rest}>
    {children}
  </a>
);

describe('NewcomerCard', () => {
  it('рендерит название, категорию и ведёт на страницу инструмента', () => {
    const manifest = getToolBySlug('pdf-split');
    if (!manifest) throw new Error('manifest pdf-split not found');

    renderWithI18n(
      <NewcomerCard
        manifest={manifest}
        categoryLabel="Документы"
        color="#DC2626"
        linkComponent={TestLink}
      />,
    );

    const link = screen.getByRole('link', { name: 'Разделить PDF' });
    expect(link).toHaveAttribute('href', '/tools/pdf-split');
    expect(screen.getByText('Документы')).toBeInTheDocument();
  });
});
