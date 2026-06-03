import { PdfPageGrid, PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';
import { Label, Radio, RadioGroup, Switch, Typography } from '@heroui/react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { env } from '@/lib/env';

type Angle = 90 | 180 | 270;

interface RotateOptions extends Record<string, unknown> {
  angle: Angle;
  /** null = все страницы; иначе выбранные (1-based). */
  pages: number[] | null;
}

function RotateOptionsForm({ value, onChange, files }: OptionsFormProps<RotateOptions>) {
  const { t } = useTranslation('tools');
  const selectAll = value.pages === null;

  const pageRotations = useMemo<Record<number, number>>(() => {
    if (selectAll) return {};
    return Object.fromEntries((value.pages ?? []).map((p) => [p, value.angle]));
  }, [selectAll, value.pages, value.angle]);

  return (
    <div className="space-y-5">
      <RadioGroup
        value={String(value.angle)}
        onChange={(v) => onChange({ ...value, angle: Number(v) as Angle })}
        aria-label={t('pdf.rotate.angleLabel')}
        orientation="horizontal"
      >
        <Label>{t('pdf.rotate.angleLabel')}</Label>
        {(
          [
            ['90', t('pdf.rotate.deg90')],
            ['180', t('pdf.rotate.deg180')],
            ['270', t('pdf.rotate.deg270')],
          ] as const
        ).map(([val, label]) => (
          <Radio key={val} value={val}>
            <Radio.Control>
              <Radio.Indicator />
            </Radio.Control>
            <Radio.Content>
              <Label>{label}</Label>
            </Radio.Content>
          </Radio>
        ))}
      </RadioGroup>

      <Switch
        isSelected={selectAll}
        onChange={(all) => onChange({ ...value, pages: all ? null : [] })}
        aria-label={t('pdf.rotate.allPages')}
      >
        <Switch.Control>
          <Switch.Thumb />
        </Switch.Control>
        {selectAll ? t('pdf.rotate.allPages') : t('pdf.rotate.selectPages')}
      </Switch>

      {!selectAll && files[0] ? (
        <div className="space-y-2">
          <Typography type="body-sm" color="muted">
            {t('pdf.rotate.selectHint')}
          </Typography>
          <PdfPageGrid
            file={files[0]}
            thumbnailSize="sm"
            selectable
            selectedPages={value.pages ?? []}
            onSelectionChange={(pages) => onChange({ ...value, pages })}
            pageRotations={pageRotations}
          />
        </div>
      ) : null}
    </div>
  );
}

export default function PdfRotateTool() {
  const { t } = useTranslation('tools');
  return (
    <PdfToolTemplate<RotateOptions>
      toolSlug="pdf-rotate"
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ['.pdf'], maxFiles: 1 }}
      optionsForm={RotateOptionsForm}
      defaultOptions={{ angle: 90, pages: null }}
      validateOptions={(opts) =>
        opts.pages !== null && opts.pages.length === 0 ? t('pdf.rotate.noPagesSelected') : null
      }
    />
  );
}
