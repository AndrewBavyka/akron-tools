import { useTranslation } from 'react-i18next';
import { useCallback } from 'react';

export interface FileValidationRules {
  /** Допустимые расширения, напр. ['.pdf', '.docx']. Пустой массив — без ограничения. */
  accept: string[];
  /** Максимальный размер одного файла в байтах. */
  maxSize: number;
  /** Максимальное число файлов. */
  maxFiles: number;
}

export interface ValidationResult {
  valid: File[];
  error?: string;
}

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf('.');
  return dot >= 0 ? name.slice(dot).toLowerCase() : '';
};

const formatMb = (bytes: number): string => (bytes / (1024 * 1024)).toFixed(0);

/**
 * Валидация выбранных файлов по count/type/size с локализованными сообщениями.
 * Возвращает функцию `validate(files)` — без сайд-эффектов.
 */
export const useFileValidation = (rules: FileValidationRules) => {
  const { t } = useTranslation('tools');

  return useCallback(
    (files: File[]): ValidationResult => {
      if (files.length > rules.maxFiles) {
        return { valid: [], error: t('dropzone.errors.tooMany', { count: rules.maxFiles }) };
      }

      for (const file of files) {
        if (rules.accept.length > 0 && !rules.accept.includes(extensionOf(file.name))) {
          return {
            valid: [],
            error: t('dropzone.errors.badType', { types: rules.accept.join(', ') }),
          };
        }
        if (file.size > rules.maxSize) {
          return {
            valid: [],
            error: t('dropzone.errors.tooLarge', { size: formatMb(rules.maxSize) }),
          };
        }
      }

      return { valid: files };
    },
    [rules.accept, rules.maxSize, rules.maxFiles, t],
  );
};
