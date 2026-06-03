import { Label, ListBox, Modal, SearchField, Typography } from '@heroui/react';
import { searchTools, getAllTools, type ToolManifest } from '@browserytools/tools-registry';
import type { Key } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import { pickLocalized } from '../../lib/locale';

export interface CommandPaletteProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Вызывается при выборе инструмента (например, навигация на /tools/{slug}). */
  onSelect: (slug: string) => void;
}

/**
 * Палитра команд (Cmd+K / Ctrl+K). Собрана из HeroUI `Modal` + `SearchField` + `ListBox`
 * (клавиатурная навигация — из React Aria). Никаких сторонних command-palette либ.
 * Управление открытием — снаружи (контролируемый `isOpen`/`onOpenChange`).
 */
export function CommandPalette({ isOpen, onOpenChange, onSelect }: CommandPaletteProps) {
  const { t, i18n } = useTranslation('tools');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Фокусируем поле поиска при открытии (палитра появляется только по действию
  // пользователя — Cmd+K, — поэтому автофокус здесь уместен и доступен).
  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  // Пустой запрос → показываем все инструменты, иначе — результаты поиска.
  const results: ToolManifest[] = useMemo(
    () => (query.trim() ? searchTools(query) : getAllTools()),
    [query],
  );

  const handleAction = (key: Key): void => {
    onSelect(String(key));
    onOpenChange(false);
    setQuery('');
  };

  return (
    <Modal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => {
        onOpenChange(open);
        if (!open) setQuery('');
      }}
    >
      <Modal.Container placement="top" size="lg">
        <Modal.Dialog aria-label={t('palette.title')}>
          <Modal.Body className="space-y-3">
            <SearchField aria-label={t('palette.placeholder')} value={query} onChange={setQuery}>
              <SearchField.Group>
                <SearchField.SearchIcon />
                <SearchField.Input ref={inputRef} placeholder={t('palette.placeholder')} />
                <SearchField.ClearButton />
              </SearchField.Group>
            </SearchField>

            {results.length > 0 ? (
              <ListBox
                aria-label={t('palette.results')}
                selectionMode="none"
                onAction={handleAction}
                className="max-h-80 overflow-auto"
                data-scrollbar="thin"
              >
                {results.map((tool) => {
                  const Icon = resolveIcon(tool.icon);
                  const name = pickLocalized(tool.names, i18n.language);
                  return (
                    <ListBox.Item key={tool.slug} id={tool.slug} textValue={name} aria-label={name}>
                      <Icon className="size-4" aria-hidden={true} />
                      <div className="flex flex-col">
                        <Label>{name}</Label>
                        <Typography type="body-xs" color="muted">
                          {pickLocalized(tool.descriptions, i18n.language)}
                        </Typography>
                      </div>
                    </ListBox.Item>
                  );
                })}
              </ListBox>
            ) : (
              <Typography type="body-sm" color="muted" className="px-2 py-6 text-center">
                {t('palette.empty')}
              </Typography>
            )}
          </Modal.Body>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
