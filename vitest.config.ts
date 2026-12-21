import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

// Every primitive is tested in a real browser: pointer, focus and layout are what they are about.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // A Solid diagnostic fails the test.
    setupFiles: ['test/solid-diagnostics.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(),
      instances: [{ browser: 'chromium' }],
    },
  },
});
