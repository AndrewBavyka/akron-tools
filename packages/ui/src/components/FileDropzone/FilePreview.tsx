import { Button, Card, Typography } from '@heroui/react';
import { File as FileIcon, FileImage, FileText, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface FilePreviewProps {
  file: File;
  onRemove?: () => void;
}

const iconForFile = (file: File): LucideIcon => {
  if (file.type.startsWith('image/')) return FileImage;
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) return FileText;
  return FileIcon;
};

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${String(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Превью выбранного файла: иконка по типу, имя, размер, кнопка удаления. */
export function FilePreview({ file, onRemove }: FilePreviewProps) {
  const { t } = useTranslation('tools');
  const Icon = iconForFile(file);

  return (
    <Card>
      <Card.Content className="flex items-center gap-3 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-small bg-accent-soft text-accent-soft-foreground">
          <Icon className="size-5" aria-hidden={true} />
        </span>
        <div className="min-w-0 flex-1">
          <Typography type="body-sm" className="truncate font-medium">
            {file.name}
          </Typography>
          <Typography type="body-xs" color="muted">
            {formatSize(file.size)}
          </Typography>
        </div>
        {onRemove ? (
          <Button variant="tertiary" size="sm" aria-label={t('dropzone.remove')} onPress={onRemove}>
            <X className="size-4" aria-hidden={true} />
          </Button>
        ) : null}
      </Card.Content>
    </Card>
  );
}
