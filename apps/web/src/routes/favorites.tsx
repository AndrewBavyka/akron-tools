import { useTranslation } from 'react-i18next';

import { ComingSoonPage } from './ComingSoonPage';

export function FavoritesPage() {
  const { t } = useTranslation('navigation');
  return <ComingSoonPage title={t('sidebar.favorites')} />;
}
