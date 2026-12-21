import { afterEach } from 'vitest';

/*
 * A test fails when Solid's development runtime reports a diagnostic (`[STRICT_READ_UNTRACKED] …`). The repair for
 * each code is in node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md; never allow-list one.
 */
const CODE = /^\[([A-Z][A-Z0-9_]+)\]/;
const found: string[] = [];
for (const level of ['warn', 'error'] as const) {
  const original = console[level].bind(console);
  console[level] = (...args: unknown[]) => {
    if (typeof args[0] === 'string' && CODE.test(args[0])) found.push(args[0]);
    original(...args);
  };
}

afterEach(() => {
  const seen = found.splice(0);
  if (seen.length > 0) throw new Error(`Solid diagnostics in the console:\n${seen.join('\n\n')}`);
});
