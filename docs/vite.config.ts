import solid from '@solidjs/vite-plugin';
import { defineConfig } from 'vite';

// Served under /primitives/, where GitHub Pages puts this repo (.github/workflows/pages.yml).
// `--mode checks` (the Playwright checks) builds with Solid's development runtime, so every diagnostic it
// reports reaches the console and fails the check (checks/fixture.ts).
export default defineConfig(({ mode }) => ({
  base: '/primitives/',
  plugins: [solid({ dev: mode === 'checks' })],
  // Unminified for checks, so a diagnostic's stack names our own functions.
  build: { minify: mode !== 'checks' },
  server: { port: 5175 },
}));
