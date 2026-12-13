import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  {
    settings: { next: { rootDir: 'apps/web' } },
    rules: {
      // Pages live in apps/web/src/app; plain anchors are only used for in-page links.
      '@next/next/no-html-link-for-pages': ['error', 'apps/web/src/app'],
    },
  },
  globalIgnores([
    '**/node_modules/**',
    '**/.next/**',
    '**/next-env.d.ts',
    'playwright-report/**',
    'test-results/**',
    '.local/**',
  ]),
]);
