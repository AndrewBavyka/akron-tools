import { Card, Spinner, Typography } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { openPdfDocument, renderPageToCanvas } from '../../lib/pdfRender';

interface PdfFilePreviewProps {
  file: File;
  /** Максимальная сторона thumbnail в px (по умолчанию 160). */
  maxSize?: number;
}

/**
 * Thumbnail первой страницы PDF, отрисованный на клиенте через pdfjs-dist (headless, MIT).
 * Библиотека грузится лениво (только когда нужен превью); рендер — в canvas, мелкий размер.
 */
export function PdfFilePreview({ file, maxSize = 160 }: PdfFilePreviewProps) {
  const { t } = useTranslation('tools');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;

    const render = async (): Promise<void> => {
      try {
        const doc = await openPdfDocument(file);
        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;
        await renderPageToCanvas(doc, 1, canvas, maxSize);
        if (!cancelled) setStatus('ready');
      } catch {
        if (!cancelled) setStatus('error');
      }
    };

    void render();
    return () => {
      cancelled = true;
    };
  }, [file, maxSize]);

  return (
    <Card className="inline-flex">
      <Card.Content className="flex flex-col items-center gap-2 p-2">
        <div
          className="flex items-center justify-center bg-default"
          style={{ width: maxSize, height: maxSize }}
        >
          {status === 'loading' ? <Spinner size="sm" /> : null}
          {status === 'error' ? (
            <Typography type="body-xs" color="muted">
              {t('preview.unavailable')}
            </Typography>
          ) : null}
          <canvas
            ref={canvasRef}
            className={status === 'ready' ? 'max-h-full max-w-full' : 'hidden'}
            aria-label={t('preview.firstPage')}
          />
        </div>
        <Typography type="body-xs" color="muted" className="max-w-[160px] truncate">
          {file.name}
        </Typography>
      </Card.Content>
    </Card>
  );
}
