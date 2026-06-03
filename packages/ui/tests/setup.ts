import '@testing-library/jest-dom/vitest';

import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Размонтируем дерево между тестами, чтобы не текли DOM-узлы и эффекты.
afterEach(() => {
  cleanup();
});
