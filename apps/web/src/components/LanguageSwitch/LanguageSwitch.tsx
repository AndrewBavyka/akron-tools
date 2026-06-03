import { ListBox, Select } from '@heroui/react';
import type { Key } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from '@/lib/i18n';
import type { Language } from '@/lib/i18n';

function resolveLanguage(lng: string | undefined): Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(lng ?? '')
    ? (lng as Language)
    : DEFAULT_LANGUAGE;
}

export function LanguageSwitch() {
  const { t, i18n } = useTranslation('common');
  const current = resolveLanguage(i18n.resolvedLanguage);

  const handleChange = (value: Key | Key[] | null): void => {
    if (typeof value === 'string') {
      void i18n.changeLanguage(value);
    }
  };

  return (
    <Select
      aria-label={t('language.label')}
      value={current}
      onChange={handleChange}
      className="w-36"
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox aria-label={t('language.label')}>
          <ListBox.Item id="ru" textValue={t('language.ru')}>
            {t('language.ru')}
            <ListBox.ItemIndicator />
          </ListBox.Item>
          <ListBox.Item id="en" textValue={t('language.en')}>
            {t('language.en')}
            <ListBox.ItemIndicator />
          </ListBox.Item>
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
