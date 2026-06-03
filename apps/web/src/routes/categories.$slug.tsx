import { useParams } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import { ComingSoonPage } from './ComingSoonPage';

export function CategoryPage() {
  const { slug } = useParams({ from: '/categories/$slug' });
  const { t } = useTranslation('navigation');
  // Известная категория → локализованное имя; иначе показываем сам slug.
  const title = t(`categories.${slug}`, { defaultValue: slug });
  return <ComingSoonPage title={title} />;
}
