import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

export default tseslint.config(
  {
    name: 'browserytools/ignores',
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/target/**',
      '**/.next/**',
      '**/.turbo/**',
      '**/coverage/**',
      '**/.venv/**',
      '.husky/_/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    name: 'browserytools/react',
    files: ['**/*.{jsx,tsx}'],
    plugins: {
      react,
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/react-in-jsx-scope': 'off',
      'react/jsx-uses-react': 'off',
      'react/prop-types': 'off',
    },
  },
  {
    name: 'browserytools/node-config-files',
    files: ['**/*.{js,cjs,mjs}', '**/*.config.{ts,mts,cts}'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Тест-инфра: пустые стабы (полифилы jsdom, моки) — норма.
    name: 'browserytools/tests',
    files: ['**/*.{test,spec}.{ts,tsx}', '**/tests/**', '**/e2e/**'],
    rules: {
      '@typescript-eslint/no-empty-function': 'off',
    },
  },
  prettier,
);
