import { I18nProvider } from '@heroui/react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Синхронизирует локаль React Aria (HeroUI) с текущим языком i18next.
 * Ре-рендерится при смене языка (useTranslation подписан на languageChanged).
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation();
  return <I18nProvider locale={i18n.resolvedLanguage ?? i18n.language}>{children}</I18nProvider>;
}
