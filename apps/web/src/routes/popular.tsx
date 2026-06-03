import { useTranslation } from 'react-i18next';

import { ComingSoonPage } from './ComingSoonPage';

export function PopularPage() {
  const { t } = useTranslation('navigation');
  return <ComingSoonPage title={t('sidebar.popular')} />;
}
