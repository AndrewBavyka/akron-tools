import LanguageDetector from 'i18next-browser-languagedetector';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from '@/locales/en/common.json';
import enHome from '@/locales/en/home.json';
import enNavigation from '@/locales/en/navigation.json';
import enTools from '@/locales/en/tools.json';
import ruCommon from '@/locales/ru/common.json';
import ruHome from '@/locales/ru/home.json';
import ruNavigation from '@/locales/ru/navigation.json';
import ruTools from '@/locales/ru/tools.json';

export const SUPPORTED_LANGUAGES = ['ru', 'en'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'ru';

const resources = {
  ru: { common: ruCommon, navigation: ruNavigation, home: ruHome, tools: ruTools },
  en: { common: enCommon, navigation: enNavigation, home: enHome, tools: enTools },
} as const;

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    ns: ['common', 'navigation', 'home', 'tools'],
    defaultNS: 'common',
    detection: {
      order: ['localStorage', 'navigator'],
      lookupLocalStorage: 'bt.lang',
      caches: ['localStorage'],
    },
    interpolation: {
      escapeValue: false, // React уже экранирует
    },
  });

// Держим атрибут lang на <html> в синхроне с выбранным языком (доступность).
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});

export default i18n;
