import { Button, Card, Link, Typography } from '@heroui/react';
import { CheckCircle2, Download, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export interface ResultPanelProps {
  /** Ссылка для скачивания результата (presigned URL). */
  downloadUrl: string;
  /** Имя файла результата. */
  filename: string;
  /** Сбросить инструмент к начальному состоянию. */
  onReset: () => void;
  /** Опциональный блок с метриками результата (рендерит конкретный инструмент). */
  metrics?: ReactNode;
}

/** Панель результата: успех, опц. метрики, скачивание, сброс. */
export function ResultPanel({ downloadUrl, filename, onReset, metrics }: ResultPanelProps) {
  const { t } = useTranslation('tools');

  return (
    <Card>
      <Card.Header>
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-success-soft text-success-soft-foreground">
            <CheckCircle2 className="size-5" aria-hidden={true} />
          </span>
          <div>
            <Card.Title>{t('result.title')}</Card.Title>
            <Card.Description>{filename}</Card.Description>
          </div>
        </div>
      </Card.Header>
      {metrics ? <Card.Content>{metrics}</Card.Content> : null}
      <Card.Footer className="flex flex-wrap items-center gap-3">
        <Link href={downloadUrl} download={filename} className="no-underline">
          <Download className="size-4" aria-hidden={true} />
          <Typography type="body-sm">{t('result.download')}</Typography>
        </Link>
        <Button variant="tertiary" onPress={onReset}>
          <RotateCcw className="size-4" aria-hidden={true} />
          <Typography type="body-sm">{t('result.reset')}</Typography>
        </Button>
      </Card.Footer>
    </Card>
  );
}
