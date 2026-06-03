import { PdfPageGrid, PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';
import { Input, Label, NumberField, Tabs, Typography } from '@heroui/react';
import type { Key } from 'react';
import { useTranslation } from 'react-i18next';

import { env } from '@/lib/env';

type SplitMode = 'every_page' | 'by_ranges' | 'every_n_pages' | 'odd_even';

interface SplitOptions extends Record<string, unknown> {
  mode: SplitMode;
  ranges_text?: string;
  chunk_size?: number;
}

function SplitOptionsForm({ value, onChange }: OptionsFormProps<SplitOptions>) {
  const { t } = useTranslation('tools');

  return (
    <div className="space-y-4">
      <Typography type="body-sm" className="font-medium">
        {t('pdf.split.modeLabel')}
      </Typography>
      <Tabs
        selectedKey={value.mode}
        onSelectionChange={(key: Key) => onChange({ ...value, mode: key as SplitMode })}
        aria-label={t('pdf.split.modeLabel')}
      >
        <Tabs.ListContainer>
          <Tabs.List aria-label={t('pdf.split.modeLabel')}>
            <Tabs.Tab id="every_page">
              {t('pdf.split.everyPage')}
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="by_ranges">
              {t('pdf.split.byRanges')}
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="every_n_pages">
              {t('pdf.split.everyN')}
              <Tabs.Indicator />
            </Tabs.Tab>
            <Tabs.Tab id="odd_even">
              {t('pdf.split.oddEven')}
              <Tabs.Indicator />
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>

      {value.mode === 'by_ranges' ? (
        <div className="space-y-1">
          <Label>{t('pdf.split.rangesLabel')}</Label>
          <Input
            value={value.ranges_text ?? ''}
            onChange={(event) => onChange({ ...value, ranges_text: event.target.value })}
            placeholder={t('pdf.split.rangesPlaceholder')}
            aria-label={t('pdf.split.rangesLabel')}
          />
          <Typography type="body-xs" color="muted">
            {t('pdf.split.rangesHelp')}
          </Typography>
        </div>
      ) : null}

      {value.mode === 'every_n_pages' ? (
        <NumberField
          value={value.chunk_size ?? 1}
          onChange={(num) => onChange({ ...value, chunk_size: num ?? 1 })}
          minValue={1}
          aria-label={t('pdf.split.chunkLabel')}
        >
          <Label>{t('pdf.split.chunkLabel')}</Label>
          <NumberField.Group>
            <NumberField.DecrementButton />
            <NumberField.Input />
            <NumberField.IncrementButton />
          </NumberField.Group>
        </NumberField>
      ) : null}
    </div>
  );
}

const validate = (opts: SplitOptions): string | null => {
  if (opts.mode === 'by_ranges' && !opts.ranges_text?.trim()) return 'rangesInvalid';
  if (opts.mode === 'every_n_pages' && (!opts.chunk_size || opts.chunk_size < 1))
    return 'chunkInvalid';
  return null;
};

export default function PdfSplitTool() {
  const { t } = useTranslation('tools');
  return (
    <PdfToolTemplate<SplitOptions>
      toolSlug="pdf-split"
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ['.pdf'], maxFiles: 1 }}
      optionsForm={SplitOptionsForm}
      defaultOptions={{ mode: 'every_page' }}
      validateOptions={(opts) => {
        const key = validate(opts);
        return key ? t(`pdf.split.${key}`) : null;
      }}
      renderUploaded={(files) =>
        files[0] ? <PdfPageGrid file={files[0]} thumbnailSize="sm" /> : null
      }
    />
  );
}
