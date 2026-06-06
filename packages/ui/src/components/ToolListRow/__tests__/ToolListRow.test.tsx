import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mockManifest } from '../../../../tests/manifest';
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
    renderWithI18n(
      <ToolListRow
        manifest={mockManifest}
        categoryLabel="Документы"
        color="#DC2626"
        openLabel="Открыть"
        linkComponent={TestLink}
      />,
    );

    expect(screen.getByText('Тестовый инструмент')).toBeInTheDocument();
    expect(screen.getByText('Документы')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: 'Открыть: Тестовый инструмент' });
    expect(link).toHaveAttribute('href', '/tools/sample-tool');
  });
});
