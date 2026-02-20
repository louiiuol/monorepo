import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['apps/gourmy-api/src/**/*.spec.ts'],
  },
});
