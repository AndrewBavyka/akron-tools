import type { LocalizedString } from '@browserytools/tools-registry';

/** Поддерживаемые языки UI (совпадают с apps/web). */
export type UiLanguage = 'ru' | 'en';

/** Нормализует код языка i18next (`ru-RU`, `en`) к поддерживаемому, дефолт — `ru`. */
export const normalizeLanguage = (lng: string | undefined): UiLanguage =>
  lng?.toLowerCase().startsWith('en') ? 'en' : 'ru';

/** Достаёт строку нужного языка из LocalizedString. */
export const pickLocalized = (value: LocalizedString, lng: string | undefined): string =>
  value[normalizeLanguage(lng)];
