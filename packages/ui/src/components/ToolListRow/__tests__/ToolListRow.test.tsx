import { getToolBySlug } from '@browserytools/tools-registry';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import type { ToolLinkProps } from '../../../lib/link';
import { ToolListRow } from '../ToolListRow';

const TestLink = ({ to, children, className, ...rest }: ToolLinkProps) => (
  <a href={to} className={className} {...rest}>
    {children}
  </a>
);

describe('ToolListRow', () => {
  it('рендерит название, категорию и кнопку «Открыть» со ссылкой на инструмент', () => {
    const manifest = getToolBySlug('pdf-merge');
    if (!manifest) throw new Error('manifest pdf-merge not found');

    renderWithI18n(
      <ToolListRow
        manifest={manifest}
        categoryLabel="Документы"
        color="#DC2626"
        openLabel="Открыть"
        linkComponent={TestLink}
      />,
    );

    expect(screen.getByText('Объединить PDF')).toBeInTheDocument();
    expect(screen.getByText('Документы')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: 'Открыть: Объединить PDF' });
    expect(link).toHaveAttribute('href', '/tools/pdf-merge');
  });
});
