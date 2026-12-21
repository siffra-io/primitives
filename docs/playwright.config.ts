import { defineConfig, devices } from '@playwright/test';

const PORT = 4180;

/**
 * The primitives docs' own checks: each page's keyboard path and its demo's main interaction, run against the
 * built site (what the preview serves at /primitives/). CI runs them on every pull request.
 */
export default defineConfig({
  testDir: './checks',
  fullyParallel: true,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}/primitives/`,
    viewport: { width: 1440, height: 896 },
  },
  webServer: {
    command: `pnpm build:checks && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/primitives/`,
    reuseExistingServer: false,
  },
});
