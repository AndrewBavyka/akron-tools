import { Card, Typography } from '@heroui/react';
import { Hammer } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * Заглушка «Coming soon» для инструментов без реализации.
 * Реальную логику PDF добавит Phase 2.
 */
export function ComingSoon() {
  const { t } = useTranslation('tools');
  return (
    <Card>
      <Card.Content className="flex flex-col items-center gap-3 py-12 text-center">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-soft-foreground">
          <Hammer className="size-6" aria-hidden={true} />
        </span>
        <Typography.Heading level={2}>{t('comingSoon.title')}</Typography.Heading>
        <Typography type="body" color="muted" className="max-w-md">
          {t('comingSoon.description')}
        </Typography>
      </Card.Content>
    </Card>
  );
}
