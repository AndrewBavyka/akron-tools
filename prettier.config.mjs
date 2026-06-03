/**
 * Конфиг Prettier для всего монорепо.
 * Плагин сортировки Tailwind-классов подключается в задаче фронтенда (02),
 * когда появится сам Tailwind. Здесь зависимость установлена, но не активирована,
 * чтобы format:check не падал на пустом каркасе без tailwind.config.
 * @type {import("prettier").Config}
 */
export default {
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  printWidth: 100,
  tabWidth: 2,
  endOfLine: 'lf',
};
