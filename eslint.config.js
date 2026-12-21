import js from '@eslint/js';
import solid from 'eslint-plugin-solid/configs/v2';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', 'docs/test-results/**', 'docs/playwright-report/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    // Solid 2.0's own rules, each one an error: a rule worth having is worth failing on.
    files: ['src/**/*.ts', 'docs/**/*.{ts,tsx}'],
    ...solid,
    rules: Object.fromEntries(
      Object.entries(solid.rules).map(([name, level]) => [name, level === 0 || level === 'off' ? 'off' : 'error']),
    ),
  },
  {
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: globals.node },
  },
);
