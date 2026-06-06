import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mockManifest } from '../../../../tests/manifest';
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
  it('рендерит шапку, кнопку «назад» и контент', () => {
    renderWithI18n(
      <ToolLayout
        manifest={mockManifest}
        linkComponent={TestLink}
        getCategoryColor={() => '#DC2626'}
      >
        <div>tool body</div>
      </ToolLayout>,
    );

    // Заголовок инструмента.
    expect(
      screen.getByRole('heading', { level: 1, name: 'Тестовый инструмент' }),
    ).toBeInTheDocument();
    // Кнопка «назад» (App Store-стиль) вместо хлебных крошек.
    expect(screen.getByRole('button', { name: 'Назад' })).toBeInTheDocument();
    // Контент.
    expect(screen.getByText('tool body')).toBeInTheDocument();
    // Секция «похожих» инструментов не рендерится — статический реестр пуст (drop-in
    // архитектура; связанные инструменты появятся при рантайм-наполнении реестра).
  });
});
