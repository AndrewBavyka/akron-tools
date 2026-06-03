/**
 * Conventional Commits. Список разрешённых типов зафиксирован явно
 * (см. docs/conventions/commits.md).
 * @type {import("@commitlint/types").UserConfig}
 */
export default {
  extends: ['@commitlint/config-conventional'],
  rules: {
    'type-enum': [
      2,
      'always',
      [
        'feat',
        'fix',
        'chore',
        'docs',
        'refactor',
        'test',
        'perf',
        'ci',
        'build',
        'style',
        'revert',
      ],
    ],
  },
};
