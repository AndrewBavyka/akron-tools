import { Button, Card } from '@heroui/react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { useAnalytics, type ToolAnalyticsClient } from '../../analytics/context';

interface ToolErrorBoundaryProps {
  children: ReactNode;
  /** Slug инструмента — попадёт в контекст ошибки. */
  toolSlug?: string;
}

interface InnerProps extends ToolErrorBoundaryProps {
  analytics: ToolAnalyticsClient;
}

interface ToolErrorBoundaryState {
  hasError: boolean;
}

function ToolErrorFallback({ onReset }: { onReset: () => void }) {
  const { t } = useTranslation('tools');
  return (
    <Card className="mx-auto my-8 max-w-md text-center">
      <Card.Header>
        <Card.Title>{t('errorBoundary.title')}</Card.Title>
        <Card.Description>{t('errorBoundary.description')}</Card.Description>
      </Card.Header>
      <Card.Footer className="justify-center">
        <Button onPress={onReset}>{t('errorBoundary.retry')}</Button>
      </Card.Footer>
    </Card>
  );
}

class InnerBoundary extends Component<InnerProps, ToolErrorBoundaryState> {
  override state: ToolErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ToolErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Шлём в модуль логирования ошибок (задача 08). Приватность: только имя инструмента
    // и component-stack, без пользовательских данных.
    this.props.analytics.trackError(error, {
      tool_slug: this.props.toolSlug,
      react_component_stack: info.componentStack,
    });
  }

  private readonly handleReset = (): void => {
    this.setState({ hasError: false });
  };

  override render(): ReactNode {
    if (this.state.hasError) {
      return <ToolErrorFallback onReset={this.handleReset} />;
    }
    return this.props.children;
  }
}

/**
 * Локальный ErrorBoundary вокруг конкретного инструмента: ошибка в одном инструменте
 * не роняет весь AppShell, fallback на HeroUI, и ошибка улетает в аналитику.
 *
 * Тонкая функциональная обёртка достаёт клиента аналитики из контекста (хук нельзя
 * вызвать в классе) и прокидывает его в class-boundary.
 */
export function ToolErrorBoundary({ children, toolSlug }: ToolErrorBoundaryProps) {
  const analytics = useAnalytics();
  return (
    <InnerBoundary analytics={analytics} {...(toolSlug !== undefined ? { toolSlug } : {})}>
      {children}
    </InnerBoundary>
  );
}
