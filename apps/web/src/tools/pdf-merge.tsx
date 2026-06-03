import { PdfToolTemplate, type OptionsFormProps } from '@browserytools/ui';
import { Button, Card, Switch, Typography } from '@heroui/react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { env } from '@/lib/env';

interface MergeOptions extends Record<string, unknown> {
  keep_bookmarks: boolean;
}

function MergeOptionsForm({ value, onChange }: OptionsFormProps<MergeOptions>) {
  const { t } = useTranslation('tools');
  return (
    <Switch
      isSelected={value.keep_bookmarks}
      onChange={(selected) => onChange({ keep_bookmarks: selected })}
      aria-label={t('pdf.merge.keepBookmarks')}
    >
      <Switch.Control>
        <Switch.Thumb />
      </Switch.Control>
      {t('pdf.merge.keepBookmarks')}
    </Switch>
  );
}

/** Переупорядочиваемый список файлов (стрелки вверх/вниз — без сторонних DnD-либ). */
function ReorderableFiles({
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
    <div className="space-y-2">
      <Typography type="body-sm" color="muted">
        {t('pdf.merge.order')}
      </Typography>
      <ul className="space-y-2">
        {files.map((file, index) => (
          <li key={`${file.name}-${String(file.size)}-${String(index)}`}>
            <Card>
              <Card.Content className="flex items-center gap-3 py-2">
                <FileText className="size-5 shrink-0 text-accent-soft-foreground" aria-hidden />
                <Typography type="body-sm" className="min-w-0 flex-1 truncate">
                  {file.name}
                </Typography>
                <Button
                  variant="tertiary"
                  size="sm"
                  aria-label={t('pdf.merge.moveUp')}
                  isDisabled={index === 0}
                  onPress={() => move(index, -1)}
                >
                  <ChevronUp className="size-4" aria-hidden />
                </Button>
                <Button
                  variant="tertiary"
                  size="sm"
                  aria-label={t('pdf.merge.moveDown')}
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
    </div>
  );
}

export default function PdfMergeTool() {
  const { t } = useTranslation('tools');
  return (
    <PdfToolTemplate<MergeOptions>
      toolSlug="pdf-merge"
      apiBaseUrl={env.VITE_API_URL}
      upload={{ accept: ['.pdf'], maxFiles: 20, minFiles: 2 }}
      optionsForm={MergeOptionsForm}
      defaultOptions={{ keep_bookmarks: true }}
      validateOptions={() => null}
      renderUploaded={(files, setFiles) =>
        files.length < 2 ? (
          <Typography type="body-sm" color="muted">
            {t('pdf.merge.needTwo')}
          </Typography>
        ) : (
          <ReorderableFiles files={files} setFiles={setFiles} />
        )
      }
    />
  );
}
