import { screen } from '@testing-library/react';
import { Combine } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { renderWithI18n } from '../../../../tests/render';
import type { ToolLinkProps } from '../../../lib/link';
import { FeaturedCard } from '../FeaturedCard';

const TestLink = ({ to, children, className, ...rest }: ToolLinkProps) => (
  <a href={to} className={className} {...rest}>
    {children}
  </a>
);

describe('FeaturedCard', () => {
  it('рендерит kicker, заголовок, подзаголовок и ссылку', () => {
    renderWithI18n(
      <FeaturedCard
        kicker="Наш фаворит недели"
        title="Сжать PDF"
        subtitle="Уменьшает размер PDF"
        icon={Combine}
        to="/tools/pdf-compress"
        linkComponent={TestLink}
        gradientClassName="bg-linear-to-br from-indigo-950 to-indigo-600"
        glowColor="#6366f1"
      />,
    );

    expect(screen.getByText('Наш фаворит недели')).toBeInTheDocument();
    expect(screen.getByText('Сжать PDF')).toBeInTheDocument();
    expect(screen.getByText('Уменьшает размер PDF')).toBeInTheDocument();

    const link = screen.getByRole('link', { name: 'Сжать PDF' });
    expect(link).toHaveAttribute('href', '/tools/pdf-compress');
    // Градиент применяется на ссылке-карточке.
    expect(link.className).toContain('from-indigo-950');
  });
});
