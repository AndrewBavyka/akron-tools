import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AnalyticsProvider, type ToolAnalyticsClient } from '../../../analytics/context';
import i18n from '../../../../tests/i18n';
import { I18nextProvider } from 'react-i18next';
import { ToolErrorBoundary } from '../ToolErrorBoundary';

function Boom(): never {
  throw new Error('kaboom');
}

const makeClient = (): ToolAnalyticsClient => ({
  trackTool: () => ({ start: vi.fn(), complete: vi.fn(), fail: vi.fn() }),
  trackError: vi.fn(),
});

describe('ToolErrorBoundary', () => {
  beforeEach(() => {
    // Подавляем шумный React error-log в выводе теста.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('показывает fallback и шлёт ошибку в аналитику с tool_slug', () => {
    const client = makeClient();
    render(
      <I18nextProvider i18n={i18n}>
        <AnalyticsProvider client={client}>
          <ToolErrorBoundary toolSlug="pdf-merge">
            <Boom />
          </ToolErrorBoundary>
        </AnalyticsProvider>
      </I18nextProvider>,
    );

    expect(screen.getByText('Ошибка инструмента')).toBeInTheDocument();
    expect(client.trackError).toHaveBeenCalledTimes(1);
    const [error, context] = (client.trackError as ReturnType<typeof vi.fn>).mock.calls[0]!;
    expect((error as Error).message).toBe('kaboom');
    expect((context as Record<string, unknown>).tool_slug).toBe('pdf-merge');
  });
});
