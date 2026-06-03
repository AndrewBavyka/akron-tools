import { PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';
import {
  Card,
  Label,
  ListBox,
  Radio,
  RadioGroup,
  Select,
  Slider,
  Switch,
  Typography,
} from '@heroui/react';
import type { Key } from '@heroui/react';
import { ChevronDown, ChevronUp, Image as ImageIcon } from 'lucide-react';
import { Button } from '@heroui/react';
import { useTranslation } from 'react-i18next';

import { env } from '@/lib/env';

type Size = 'A4' | 'Letter' | 'A3' | 'fit';
type Orientation = 'auto' | 'portrait' | 'landscape';

interface JpgToPdfOptions extends Record<string, unknown> {
  page_size: Size;
  orientation: Orientation;
  margin_mm: number;
  fit_to_page: boolean;
}

const ACCEPT = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.bmp', '.tiff'];

function asNumber(v: number | number[]): number {
  return Array.isArray(v) ? (v[0] ?? 0) : v;
}

function JpgToPdfOptionsForm({ value, onChange }: OptionsFormProps<JpgToPdfOptions>) {
  const { t } = useTranslation('tools');
  const fit = value.page_size === 'fit';

  return (
    <div className="space-y-5">
      <Select
        value={value.page_size}
        onChange={(v: Key | Key[] | null) => {
          if (typeof v === 'string') onChange({ ...value, page_size: v as Size });
        }}
        aria-label={t('pdf.fromJpg.pageSize')}
        className="w-48"
      >
        <Label>{t('pdf.fromJpg.pageSize')}</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox aria-label={t('pdf.fromJpg.pageSize')}>
            <ListBox.Item id="A4" textValue="A4">
              A4
              <ListBox.ItemIndicator />
            </ListBox.Item>
            <ListBox.Item id="Letter" textValue="Letter">
              Letter
              <ListBox.ItemIndicator />
            </ListBox.Item>
            <ListBox.Item id="A3" textValue="A3">
              A3
              <ListBox.ItemIndicator />
            </ListBox.Item>
            <ListBox.Item id="fit" textValue={t('pdf.fromJpg.fitSize')}>
              {t('pdf.fromJpg.fitSize')}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          </ListBox>
        </Select.Popover>
      </Select>

      {!fit ? (
        <>
          <RadioGroup
            value={value.orientation}
            onChange={(v) => onChange({ ...value, orientation: v as Orientation })}
            aria-label={t('pdf.fromJpg.orientation')}
            orientation="horizontal"
          >
            <Label>{t('pdf.fromJpg.orientation')}</Label>
            {(['auto', 'portrait', 'landscape'] as const).map((o) => (
              <Radio key={o} value={o}>
                <Radio.Control>
                  <Radio.Indicator />
                </Radio.Control>
                <Radio.Content>
                  <Label>{t(`pdf.fromJpg.orientations.${o}`)}</Label>
                </Radio.Content>
              </Radio>
            ))}
          </RadioGroup>

          <Slider
            value={value.margin_mm}
            onChange={(v) => onChange({ ...value, margin_mm: asNumber(v) })}
            minValue={0}
            maxValue={50}
            step={1}
            className="max-w-sm"
          >
            <Label>{t('pdf.fromJpg.margin')}</Label>
            <Slider.Output />
            <Slider.Track>
              <Slider.Fill />
              <Slider.Thumb />
            </Slider.Track>
          </Slider>

          <Switch
            isSelected={value.fit_to_page}
            onChange={(sel) => onChange({ ...value, fit_to_page: sel })}
            aria-label={t('pdf.fromJpg.fitToPage')}
          >
            <Switch.Control>
              <Switch.Thumb />
            </Switch.Control>
            {t('pdf.fromJpg.fitToPage')}
          </Switch>
        </>
      ) : null}
    </div>
  );
}

/** Переупорядочиваемый список изображений (стрелки вверх/вниз, без сторонних DnD-либ). */
function ReorderableImages({
  files,
  setFiles,
}: {
  files: File[];
  setFiles: (next: File[]) => void;
}) {
  const { t } = useTranslation('tools');
  const move = (index: number, delta: number): void => {
    const target = index + delta;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [moved] = next.splice(index, 1);
    if (moved) next.splice(target, 0, moved);
    setFiles(next);
  };

  return (
    <ul className="space-y-2">
      {files.map((file, index) => (
        <li key={`${file.name}-${String(file.size)}-${String(index)}`}>
          <Card>
            <Card.Content className="flex items-center gap-3 py-2">
              <ImageIcon className="size-5 shrink-0 text-accent-soft-foreground" aria-hidden />
              <Typography type="body-sm" className="min-w-0 flex-1 truncate">
                {file.name}
              </Typography>
              <Button
                variant="tertiary"
                size="sm"
                aria-label={t('pdf.fromJpg.moveUp')}
                isDisabled={index === 0}
                onPress={() => move(index, -1)}
              >
                <ChevronUp className="size-4" aria-hidden />
              </Button>
              <Button
                variant="tertiary"
                size="sm"
                aria-label={t('pdf.fromJpg.moveDown')}
                isDisabled={index === files.length - 1}
                onPress={() => move(index, 1)}
              >
                <ChevronDown className="size-4" aria-hidden />
              </Button>
            </Card.Content>
          </Card>
        </li>
      ))}
    </ul>
  );
}

export default function JpgToPdfTool() {
  return (
    <PdfToolTemplate<JpgToPdfOptions>
      toolSlug="jpg-to-pdf"
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ACCEPT, maxFiles: 50 }}
      optionsForm={JpgToPdfOptionsForm}
      defaultOptions={{
        page_size: 'A4',
        orientation: 'auto',
        margin_mm: 10,
        fit_to_page: true,
      }}
      renderUploaded={(files, setFiles) => <ReorderableImages files={files} setFiles={setFiles} />}
    />
  );
}
