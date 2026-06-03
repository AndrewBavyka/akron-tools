import { Spinner, Typography } from '@heroui/react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { openPdfDocument, type PdfDocument } from '../../lib/pdfRender';
import { PdfPageThumbnail } from './PdfPageThumbnail';

export interface PdfPageGridProps {
  file: File;
  selectable?: boolean;
  /** Выбранные страницы (1-based). */
  selectedPages?: number[];
  onSelectionChange?: (pages: number[]) => void;
  /** Доп. индикаторы по странице (1-based → node). */
  pageBadges?: Record<number, ReactNode>;
  /** CSS-поворот превью по странице (1-based → градусы). */
  pageRotations?: Record<number, number>;
  thumbnailSize?: 'sm' | 'md' | 'lg';
}

const SIZE_PX: Record<NonNullable<PdfPageGridProps['thumbnailSize']>, number> = {
  sm: 96,
  md: 140,
  lg: 200,
};

// При большом числе страниц переходим на виртуализацию (рендерим только видимые ряды).
const VIRTUALIZE_THRESHOLD = 100;

export function PdfPageGrid({
  file,
  selectable = false,
  selectedPages = [],
  onSelectionChange,
  pageBadges,
  pageRotations,
  thumbnailSize = 'md',
}: PdfPageGridProps) {
  const { t } = useTranslation('tools');
  const [doc, setDoc] = useState<PdfDocument | null>(null);
  const [error, setError] = useState(false);
  const size = SIZE_PX[thumbnailSize];

  useEffect(() => {
    let cancelled = false;
    openPdfDocument(file)
      .then((d) => {
        if (!cancelled) setDoc(d);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [file]);

  const selected = useMemo(() => new Set(selectedPages), [selectedPages]);

  const toggle = (page: number): void => {
    if (!onSelectionChange) return;
    const next = new Set(selected);
    if (next.has(page)) next.delete(page);
    else next.add(page);
    onSelectionChange([...next].sort((a, b) => a - b));
  };

  if (error) {
    return (
      <Typography type="body-sm" color="muted">
        {t('preview.unavailable')}
      </Typography>
    );
  }
  if (!doc) {
    return (
      <div className="flex justify-center py-6">
        <Spinner size="md" />
      </div>
    );
  }

  const pages = Array.from({ length: doc.numPages }, (_, i) => i + 1);

  const renderThumb = (page: number): ReactNode => (
    <PdfPageThumbnail
      doc={doc}
      pageNumber={page}
      size={size}
      selectable={selectable}
      selected={selected.has(page)}
      {...(onSelectionChange ? { onToggle: toggle } : {})}
      {...(pageBadges?.[page] !== undefined ? { badge: pageBadges[page] } : {})}
      {...(pageRotations?.[page] !== undefined ? { previewRotation: pageRotations[page] } : {})}
    />
  );

  if (pages.length <= VIRTUALIZE_THRESHOLD) {
    return (
      <ul
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${String(size + 24)}px, 1fr))` }}
      >
        {pages.map((page) => (
          <li key={page}>{renderThumb(page)}</li>
        ))}
      </ul>
    );
  }

  return <VirtualizedGrid pages={pages} cellSize={size + 40} renderThumb={renderThumb} />;
}

function VirtualizedGrid({
  pages,
  cellSize,
  renderThumb,
}: {
  pages: number[];
  cellSize: number;
  renderThumb: (page: number) => ReactNode;
}) {
  const parentRef = useRef<HTMLDivElement>(null);
  const [columns, setColumns] = useState(4);

  useEffect(() => {
    const el = parentRef.current;
    if (!el) return;
    const update = (): void => setColumns(Math.max(1, Math.floor(el.clientWidth / cellSize)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [cellSize]);

  const rowCount = Math.ceil(pages.length / columns);
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => parentRef.current,
    estimateSize: () => cellSize,
    overscan: 3,
  });

  return (
    <div ref={parentRef} className="max-h-[70vh] overflow-auto" data-scrollbar="thin">
      <div style={{ height: virtualizer.getTotalSize(), position: 'relative', width: '100%' }}>
        {virtualizer.getVirtualItems().map((row) => {
          const start = row.index * columns;
          const rowPages = pages.slice(start, start + columns);
          return (
            <div
              key={row.key}
              className="absolute left-0 top-0 grid w-full gap-3"
              style={{
                transform: `translateY(${String(row.start)}px)`,
                gridTemplateColumns: `repeat(${String(columns)}, 1fr)`,
              }}
            >
              {rowPages.map((page) => (
                <div key={page}>{renderThumb(page)}</div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
