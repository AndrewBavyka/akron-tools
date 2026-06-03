import { Button, Card } from '@heroui/react';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

export function NotFound() {
  const { t } = useTranslation('common');
  const navigate = useNavigate();

  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <Card className="max-w-md text-center">
        <Card.Header>
          <Card.Title>{t('notFound.title')}</Card.Title>
          <Card.Description>{t('notFound.description')}</Card.Description>
        </Card.Header>
        <Card.Footer className="justify-center">
          <Button onPress={() => void navigate({ to: '/' })}>{t('actions.goHome')}</Button>
        </Card.Footer>
      </Card>
    </div>
  );
}
