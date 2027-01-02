import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: [
      'src/modules/storage/__tests__/**/*.test.ts',
      'src/modules/notifications/__tests__/**/*.test.ts',
    ],
    testTimeout: 30000,
  },
});
