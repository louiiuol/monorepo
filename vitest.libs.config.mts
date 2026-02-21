import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@shared/trpc': resolve(rootDir, 'libs/shared/trpc/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
  },
});
