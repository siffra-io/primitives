import { appendFileSync } from 'node:fs';
import { test as base, expect } from '@playwright/test';

/**
 * Every check runs on Solid's development runtime (`build:checks`) with the attribution engine on
 * (src/diagnostics.ts), and fails when Solid reports a diagnostic in the console (`[STRICT_READ_UNTRACKED] …`,
 * `[HUGE_FAN_OUT] …`, `[SILENT_HOLD] …`), as it would on a console error. The repair for each code is in
 * node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md; never allow-list one.
 *
 * Two codes measure wall-clock time (HOT_SCOPE_TIME, WASTED_RECOMPUTE), and time depends on how busy the machine
 * is: with every browser running at once, as in the push hook, they come and go between runs. There they are
 * noted on the test (a `solid-timing` annotation in the report); `pnpm docs:check:timing` runs the checks one at
 * a time with SOLID_TIMING=1 and fails on them like every other code.
 */
const CODE = /^\[([A-Z][A-Z0-9_]+)\]/;
/** `SOLID_DIAG_DUMP=<file>` appends each finding with the stack that raised it, to find where it comes from. */
const DUMP = process.env.SOLID_DIAG_DUMP;
const TIMED = /^\[(HOT_SCOPE_TIME|WASTED_RECOMPUTE)\]/;
const TIMING = process.env.SOLID_TIMING === '1';

export const test = base.extend<{ solidDiagnostics: undefined }>({
  solidDiagnostics: [
    async ({ page }, use, info) => {
      const found: string[] = [];
      if (DUMP)
        await page.addInitScript(() => {
          for (const level of ['warn', 'error'] as const) {
            const own = console[level].bind(console);
            console[level] = (...args: unknown[]) => {
              const [first] = args;
              if (first instanceof Error && /^\[[A-Z_]+\] /.test(first.message))
                own.call(console, `${first.message}\nSTACK cause ${first.stack ?? ''}`);
              else if (typeof first === 'string' && /^\[[A-Z_]+\] (?!what it|agent|deeper)/.test(first))
                own.call(
                  console,
                  `${first}\nSTACK ${args[1] instanceof Error ? `cause ${args[1].stack ?? ''}\n` : ''}${new Error().stack ?? ''}`,
                );
              else own.apply(console, args);
            };
          }
        });
      page.on('console', (message) => {
        const text = message.text();
        if (!CODE.test(text)) return;
        const [head = '', stack] = text.split('\nSTACK ');
        if (TIMING || !TIMED.test(head)) found.push(head);
        else info.annotations.push({ type: 'solid-timing', description: head.split('\n')[0] ?? head });
        if (DUMP && stack) appendFileSync(DUMP, `${JSON.stringify({ head, stack })}\n`);
      });
      await use(undefined);
      expect(found, 'Solid diagnostics in the console').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
export type { CDPSession, Locator, Page } from '@playwright/test';
