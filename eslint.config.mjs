import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import playwright from 'eslint-plugin-playwright';
import prettier from 'eslint-config-prettier/flat';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    ...playwright.configs['flat/recommended'],
    files: ['tests/e2e/**', 'tests/a11y/**', 'tests/security/**', 'tests/selftest/**'],
  },
  {
    files: ['src/components/motion/ArtPair.tsx'],
    rules: {
      // SMIL art must reach the browser unproxied; next/image would route it through the optimizer.
      '@next/next/no-img-element': 'off',
    },
  },
  {
    files: ['tests/e2e/**', 'tests/a11y/**', 'tests/security/**', 'tests/selftest/**'],
    rules: {
      // Shared assertion helpers are named expect*.
      'playwright/expect-expect': [
        'warn',
        { assertFunctionNames: ['expectTouchSized', 'expectNoViolations'] },
      ],
    },
  },
  prettier,
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    '.superpowers/**',
    '.claude/**',
    '.vercel/**',
  ]),
]);
