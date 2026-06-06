import {
  getAllTools,
  searchTools,
  type SubTool,
  type ToolManifest,
} from '@browserytools/tools-registry';
import { Label, ListBox, Modal, SearchField, Typography } from '@heroui/react';
import type { Key } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { resolveIcon } from '../../lib/icons';
import { pickLocalized } from '../../lib/locale';

export interface CommandPaletteProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Реестр инструментов (из RegistryProvider в apps/web). */
  tools: ToolManifest[];
  /**
   * Выбор результата. Для попадания по subTool embedded-приложения передаётся и subTool —
   * портал решает, как открыть (например, перейти на `${tool.url}${subTool.path}`).
   */
  onSelect: (tool: ToolManifest, subTool?: SubTool) => void;
}

interface Row {
  key: string;
  tool: ToolManifest;
  subTool?: SubTool;
  name: string;
  description: string;
}

/**
 * Палитра команд (Cmd+K / Ctrl+K). Собрана из HeroUI `Modal` + `SearchField` + `ListBox`
 * (клавиатурная навигация — из React Aria). Никаких сторонних command-palette либ.
 * Управление открытием — снаружи (контролируемый `isOpen`/`onOpenChange`).
 */
export function CommandPalette({ isOpen, onOpenChange, tools, onSelect }: CommandPaletteProps) {
  const { t, i18n } = useTranslation('tools');
  const lng = i18n.language;
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // Фокусируем поле поиска при открытии (палитра появляется только по действию
  // пользователя — Cmd+K, — поэтому автофокус здесь уместен и доступен).
  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
  }, [isOpen]);

  // Пустой запрос → все инструменты; иначе — результаты поиска (включая subTools).
  const rows: Row[] = useMemo(() => {
    if (!query.trim()) {
      return getAllTools(tools).map((tool) => ({
        key: tool.slug,
        tool,
        name: pickLocalized(tool.names, lng),
        description: pickLocalized(tool.descriptions, lng),
      }));
    }
    return searchTools(tools, query).map((r) =>
      r.subTool
        ? {
            key: `${r.tool.slug}:${r.subTool.slug}`,
            tool: r.tool,
            subTool: r.subTool,
            name: pickLocalized(r.subTool.names, lng),
            description: pickLocalized(r.tool.names, lng),
          }
        : {
            key: r.tool.slug,
            tool: r.tool,
            name: pickLocalized(r.tool.names, lng),
            description: pickLocalized(r.tool.descriptions, lng),
          },
    );
  }, [query, tools, lng]);

  const handleAction = (key: Key): void => {
    const row = rows.find((r) => r.key === String(key));
    if (row) onSelect(row.tool, row.subTool);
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

            {rows.length > 0 ? (
              <ListBox
                aria-label={t('palette.results')}
                selectionMode="none"
                onAction={handleAction}
                className="max-h-80 overflow-auto"
                data-scrollbar="thin"
              >
                {rows.map((row) => {
                  const Icon = resolveIcon(row.tool.icon);
                  return (
                    <ListBox.Item
                      key={row.key}
                      id={row.key}
                      textValue={row.name}
                      aria-label={row.name}
                    >
                      <Icon className="size-4" aria-hidden={true} />
                      <div className="flex flex-col">
                        <Label>{row.name}</Label>
                        <Typography type="body-xs" color="muted">
                          {row.description}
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
