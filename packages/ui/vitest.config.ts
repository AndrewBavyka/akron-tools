import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      // Линкуем исходники реестра напрямую (workspace), чтобы тесты не зависели от сборки.
      '@browserytools/tools-registry': fileURLToPath(
        new URL('../tools-registry/src/index.ts', import.meta.url),
      ),
    },
  },
  test: {
    // React-компоненты UI-kit + native-обёртки работают с window/document.
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
  },
});
