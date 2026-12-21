import { attribution } from 'solid-js/attribution';

/*
 * Solid's attribution engine: on in the dev server and the checks build, so the performance and
 * responsiveness diagnostics (fan-out, fan-in, waterfalls, effect loops, silent and long holds) report to the console
 * beside the always-on ones, and a check fails on any of them. `log: false`: only findings, not every re-run.
 * Production resolves solid-js/attribution to its inert build.
 *
 * The checks build scales the three budgets that are measured in time or in events per second, and only those:
 * the checks run Solid's development runtime with this engine on, several browsers at once on one machine, and
 * type and drag with no pause between events. Time there is about four times a person's, and events come far
 * faster than a hand makes them. Every other check keeps Solid's own threshold; the dev server keeps all of them.
 */
const CHECKS = import.meta.env.MODE === 'checks';
if (import.meta.env.DEV || CHECKS)
  attribution.enable({
    log: false,
    ...(CHECKS
      ? {
          hotTime: { budgetMs: 32, windowMs: 1000 },
          wastedRecompute: { minRuns: 5, ratio: 0.8, budgetMs: 8, windowMs: 1000 },
          hotRuns: { count: 480, windowMs: 1000 },
        }
      : {}),
  });
