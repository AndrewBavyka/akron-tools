import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mockManifest } from '../../../../tests/manifest';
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
    renderWithI18n(
      <NewcomerCard
        manifest={mockManifest}
        categoryLabel="Документы"
        color="#DC2626"
        linkComponent={TestLink}
      />,
    );

    const link = screen.getByRole('link', { name: 'Тестовый инструмент' });
    expect(link).toHaveAttribute('href', '/tools/sample-tool');
    expect(screen.getByText('Документы')).toBeInTheDocument();
  });
});
