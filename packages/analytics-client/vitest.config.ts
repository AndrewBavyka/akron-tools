import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Клиент работает с window/localStorage/fetch/sendBeacon — нужен DOM-окружение.
    environment: 'jsdom',
  },
});
