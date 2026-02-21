import { defineConfig } from 'vitest/config';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export default defineConfig({
  resolve: {
    alias: {
      '@shared/trpc': resolve(rootDir, 'libs/shared/trpc/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['apps/gourmy-api/src/**/*.spec.ts'],
  },
});
