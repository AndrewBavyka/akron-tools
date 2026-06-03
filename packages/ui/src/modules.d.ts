// Vite-специфичные импорты, которые tsc сам не знает.

/** `import x from '...?url'` — Vite отдаёт URL ассета строкой. */
declare module '*?url' {
  const src: string;
  export default src;
}

/** Воркер pdfjs (грузим как ?url для GlobalWorkerOptions.workerSrc). */
declare module 'pdfjs-dist/build/pdf.worker.mjs?url' {
  const src: string;
  export default src;
}
