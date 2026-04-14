import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['libs/shared/trpc/src/**/*.spec.ts'],
  },
});
