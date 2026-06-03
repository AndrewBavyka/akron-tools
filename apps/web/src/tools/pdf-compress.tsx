import { PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';
import {
  Checkbox,
  Description,
  Label,
  ProgressBar,
  Radio,
  RadioGroup,
  Separator,
  Typography,
} from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { env } from '@/lib/env';

type Level = 'low' | 'medium' | 'high' | 'extreme';

interface CompressOptions extends Record<string, unknown> {
  level: Level;
  optimize_images: boolean;
  remove_metadata: boolean;
  grayscale: boolean;
}

const LEVELS: Level[] = ['low', 'medium', 'high', 'extreme'];

function CompressOptionsForm({ value, onChange }: OptionsFormProps<CompressOptions>) {
  const { t } = useTranslation('tools');
  return (
    <div className="space-y-5">
      <RadioGroup
        value={value.level}
        onChange={(v) => onChange({ ...value, level: v as Level })}
        aria-label={t('pdf.compress.level')}
      >
        <Label>{t('pdf.compress.level')}</Label>
        {LEVELS.map((lvl) => (
          <Radio key={lvl} value={lvl}>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Content>
              <Label>{t(`pdf.compress.levels.${lvl}`)}</Label>
              <Description>{t(`pdf.compress.levels.${lvl}Desc`)}</Description>
            </Radio.Content>
          </Radio>
        ))}
      </RadioGroup>

      <Separator />

      <div className="space-y-3">
        <Checkbox
          isSelected={value.optimize_images}
          onChange={(sel) => onChange({ ...value, optimize_images: sel })}
        >
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>{t('pdf.compress.optimizeImages')}</Label>
        </Checkbox>
        <Checkbox
          isSelected={value.remove_metadata}
          onChange={(sel) => onChange({ ...value, remove_metadata: sel })}
        >
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>{t('pdf.compress.removeMetadata')}</Label>
        </Checkbox>
        <Checkbox
          isSelected={value.grayscale}
          onChange={(sel) => onChange({ ...value, grayscale: sel })}
        >
          <Checkbox.Control>
            <Checkbox.Indicator />
          </Checkbox.Control>
          <Label>{t('pdf.compress.grayscale')}</Label>
        </Checkbox>
      </div>
    </div>
  );
}

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

function CompressMetrics({ meta }: { meta: Record<string, unknown> }) {
  const { t } = useTranslation('tools');
  const inputSize = Number(meta.input_size ?? 0);
  const outputSize = Number(meta.output_size ?? 0);
  const ratio = Number(meta.compression_ratio ?? 0);
  const already = Boolean(meta.already_compressed);

  if (already) {
    return (
      <Typography type="body-sm" color="muted">
        {t('pdf.compress.alreadyCompressed')}
      </Typography>
    );
  }

  return (
    <div className="space-y-2">
      <Typography type="body" className="font-medium">
        {t('pdf.compress.compressed', { percent: ratio })}
      </Typography>
      <Typography type="body-sm" color="muted">
        {t('pdf.compress.sizeChange', {
          from: formatSize(inputSize),
          to: formatSize(outputSize),
        })}
      </Typography>
      <ProgressBar
        aria-label={t('pdf.compress.level')}
        value={ratio}
        color="success"
        className="w-full max-w-sm"
      >
        <ProgressBar.Track>
          <ProgressBar.Fill />
        </ProgressBar.Track>
      </ProgressBar>
    </div>
  );
}

export default function PdfCompressTool() {
  return (
    <PdfToolTemplate<CompressOptions>
      toolSlug="pdf-compress"
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ['.pdf'], maxFiles: 1 }}
      optionsForm={CompressOptionsForm}
      defaultOptions={{
        level: 'medium',
        optimize_images: true,
        remove_metadata: false,
        grayscale: false,
      }}
      renderResultMetrics={(meta) => <CompressMetrics meta={meta} />}
    />
  );
}
