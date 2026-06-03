import { PdfPageGrid, PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';
import { Label, Radio, RadioGroup, Slider } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { env } from '@/lib/env';

type Mode = 'each_page' | 'single_long';

interface PdfToJpgOptions extends Record<string, unknown> {
  mode: Mode;
  dpi: number;
  quality: number;
}

function asNumber(v: number | number[]): number {
  return Array.isArray(v) ? (v[0] ?? 0) : v;
}

function PdfToJpgOptionsForm({ value, onChange, files }: OptionsFormProps<PdfToJpgOptions>) {
  const { t } = useTranslation('tools');
  return (
    <div className="space-y-5">
      <RadioGroup
        value={value.mode}
        onChange={(v) => onChange({ ...value, mode: v as Mode })}
        aria-label={t('pdf.toJpg.modeLabel')}
      >
        <Label>{t('pdf.toJpg.modeLabel')}</Label>
        <Radio value="each_page">
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Content>
            <Label>{t('pdf.toJpg.eachPage')}</Label>
          </Radio.Content>
        </Radio>
        <Radio value="single_long">
          <Radio.Control>
            <Radio.Indicator />
          </Radio.Control>
          <Radio.Content>
            <Label>{t('pdf.toJpg.singleLong')}</Label>
          </Radio.Content>
        </Radio>
      </RadioGroup>

      <Slider
        value={value.dpi}
        onChange={(v) => onChange({ ...value, dpi: asNumber(v) })}
        minValue={72}
        maxValue={600}
        step={1}
        className="max-w-sm"
      >
        <Label>{t('pdf.toJpg.dpi')}</Label>
        <Slider.Output />
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>

      <Slider
        value={value.quality}
        onChange={(v) => onChange({ ...value, quality: asNumber(v) })}
        minValue={10}
        maxValue={100}
        step={1}
        className="max-w-sm"
      >
        <Label>{t('pdf.toJpg.quality')}</Label>
        <Slider.Output />
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>

      {files[0] ? <PdfPageGrid file={files[0]} thumbnailSize="sm" /> : null}
    </div>
  );
}

export default function PdfToJpgTool() {
  return (
    <PdfToolTemplate<PdfToJpgOptions>
      toolSlug="pdf-to-jpg"
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ['.pdf'], maxFiles: 1 }}
      optionsForm={PdfToJpgOptionsForm}
      defaultOptions={{ mode: 'each_page', dpi: 150, quality: 85 }}
    />
  );
}
