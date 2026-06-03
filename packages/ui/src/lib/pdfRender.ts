/**
 * Тонкая обёртка над pdfjs-dist (headless, MIT) для клиентского рендера PDF в canvas.
 * Ленивая загрузка библиотеки и воркера — pdfjs тянется только когда реально нужен превью.
 */

// Минимальные типы pdfjs, которые мы используем (без зависимости на типы пакета в рантайме).
interface PdfViewport {
  width: number;
  height: number;
}
interface PdfPage {
  getViewport: (params: { scale: number }) => PdfViewport;
  render: (params: {
    canvas: HTMLCanvasElement;
    canvasContext: CanvasRenderingContext2D;
    viewport: PdfViewport;
  }) => { promise: Promise<void> };
}
export interface PdfDocument {
  numPages: number;
  getPage: (n: number) => Promise<PdfPage>;
}

/** Лениво грузит pdfjs + настраивает воркер (один раз на сессию). */
const loadPdfjs = async (): Promise<typeof import('pdfjs-dist')> => {
  const pdfjs = await import('pdfjs-dist');
  const worker = await import('pdfjs-dist/build/pdf.worker.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
};

/** Открывает PDF из File в pdfjs-документ. */
export const openPdfDocument = async (file: File): Promise<PdfDocument> => {
  const pdfjs = await loadPdfjs();
  const buffer = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
  return doc as unknown as PdfDocument;
};

/** Рендерит страницу документа в canvas, вписывая в `maxSize` по большей стороне. */
export const renderPageToCanvas = async (
  doc: PdfDocument,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  maxSize: number,
): Promise<void> => {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = maxSize / Math.max(base.width, base.height);
  const viewport = page.getViewport({ scale });
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
};
