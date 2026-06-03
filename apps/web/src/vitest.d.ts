// Подключает type-аугментацию jest-dom матчеров (toBeInTheDocument и т.п.)
// для tsc — иначе тесты под src/ не видят их типы.
import '@testing-library/jest-dom/vitest';
