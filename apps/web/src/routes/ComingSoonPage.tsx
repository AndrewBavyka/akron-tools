import { Card, Typography } from '@heroui/react';
import { Hammer } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ComingSoonPageProps {
  /** Заголовок страницы (H1). */
  title: string;
}

/**
 * Заглушка-страница «Скоро» для будущих разделов (Популярное / Избранное / Категория).
 * Шапка повторяет конструкцию главной (H1 + Separator), тело — карточка «Coming soon».
 */
export function ComingSoonPage({ title }: ComingSoonPageProps) {
  const { t } = useTranslation('navigation');

  return (
    <div>
      <div className="px-6 pt-5">
        <Typography.Heading level={1} className="text-2xl font-medium">
          {title}
        </Typography.Heading>
      </div>
      <div className="px-6 py-5">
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
      </div>
    </div>
  );
}
