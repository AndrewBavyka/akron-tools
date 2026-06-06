// Vite-специфичные импорты, которые tsc сам не знает.

/** `import x from '...?url'` — Vite отдаёт URL ассета строкой. */
declare module '*?url' {
  const src: string;
  export default src;
}
