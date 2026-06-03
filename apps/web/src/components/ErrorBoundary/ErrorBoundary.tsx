import { Button, Card } from '@heroui/react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

function ErrorFallback() {
  const { t } = useTranslation('common');
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
      <Card className="max-w-md text-center">
        <Card.Header>
          <Card.Title>{t('error.title')}</Card.Title>
          <Card.Description>{t('error.description')}</Card.Description>
        </Card.Header>
        <Card.Footer className="justify-center">
          <Button onPress={() => window.location.reload()}>{t('actions.reload')}</Button>
        </Card.Footer>
      </Card>
    </div>
  );
}

/**
 * Ловит ошибки рендера ниже по дереву и показывает запасной UI вместо белого экрана.
 * Логирование пока в консоль; модуль аналитики появится в задаче 08.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // TODO(analytics): отправлять в модуль логирования ошибок (задача 08).
    console.error('ErrorBoundary поймал ошибку:', error, info.componentStack);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return <ErrorFallback />;
    }
    return this.props.children;
  }
}
