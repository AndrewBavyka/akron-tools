import { Card, Spinner, Typography } from '@heroui/react';
import { Check } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import { renderPageToCanvas, type PdfDocument } from '../../lib/pdfRender';

interface PdfPageThumbnailProps {
  doc: PdfDocument;
  /** Номер страницы (1-based). */
  pageNumber: number;
  size: number;
  selectable?: boolean;
  selected?: boolean;
  onToggle?: (pageNumber: number) => void;
  /** Доп. индикатор (например, угол поворота). */
  badge?: ReactNode;
  /** CSS-поворот превью для feedback'а (градусы). */
  previewRotation?: number;
}

/** Один thumbnail страницы PDF (рендер через pdfjs в canvas). */
export function PdfPageThumbnail({
  doc,
  pageNumber,
  size,
  selectable = false,
  selected = false,
  onToggle,
  badge,
  previewRotation = 0,
}: PdfPageThumbnailProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPageToCanvas(doc, pageNumber, canvas, size)
      .then(() => {
        if (!cancelled) setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [doc, pageNumber, size]);

  const interactive = selectable && onToggle;

  return (
    <Card
      className={[
        'relative',
        interactive ? 'cursor-pointer' : '',
        selected ? 'ring-2 ring-accent' : '',
      ].join(' ')}
      {...(interactive
        ? {
            role: 'checkbox',
            'aria-checked': selected,
            'aria-label': `page ${String(pageNumber)}`,
            tabIndex: 0,
            onClick: () => onToggle(pageNumber),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onToggle(pageNumber);
              }
            },
          }
        : {})}
    >
      <Card.Content className="flex flex-col items-center gap-1 p-2">
        <div
          className="flex items-center justify-center bg-default"
          style={{ width: size, height: size }}
        >
          {status === 'loading' ? <Spinner size="sm" /> : null}
          <canvas
            ref={canvasRef}
            className={status === 'ready' ? 'max-h-full max-w-full transition-transform' : 'hidden'}
            style={
              previewRotation ? { transform: `rotate(${String(previewRotation)}deg)` } : undefined
            }
          />
        </div>
        <Typography type="body-xs" color="muted">
          {pageNumber}
        </Typography>
      </Card.Content>
      {selected ? (
        <span className="absolute right-1 top-1 flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Check className="size-3" aria-hidden={true} />
        </span>
      ) : null}
      {badge ? <span className="absolute left-1 top-1">{badge}</span> : null}
    </Card>
  );
}
