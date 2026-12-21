import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { tooltip, type Tooltip } from './tooltip.ts';

let made: Tooltip[] = [];
const at = <T>(xs: readonly T[], i: number): T => {
  const x = xs[i];
  if (x === undefined) throw new Error(`no ${String(i)}`);
  return x;
};
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const t of made) t.dispose();
  made = [];
  // Past the warm time, so each test starts cold.
  vi.advanceTimersByTime(5000);
  vi.useRealTimers();
  document.body.innerHTML = '';
});
const setup = (n = 1): { buttons: HTMLElement[]; tips: HTMLElement[] } => {
  document.body.innerHTML = Array.from(
    { length: n },
    (_, i) =>
      `<button id="b${String(i)}">B${String(i)}</button><div id="t${String(i)}" style="position:fixed">Tip ${String(i)}</div>`,
  ).join('');
  const buttons = Array.from({ length: n }, (_, i) => document.getElementById(`b${String(i)}`) as HTMLElement);
  const tips = Array.from({ length: n }, (_, i) => document.getElementById(`t${String(i)}`) as HTMLElement);
  return { buttons, tips };
};
const enter = (el: HTMLElement, pointerType = 'mouse'): void => {
  el.dispatchEvent(new PointerEvent('pointerenter', { pointerType }));
};
const leave = (el: HTMLElement): void => {
  el.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
};

describe('tooltip', () => {
  test('hover waits 500 ms, then shows; leaving hides', () => {
    const { buttons, tips } = setup();
    const [b, tip] = [at(buttons, 0), at(tips, 0)];
    made.push(tooltip(b, { tip: () => tip }));
    expect(tip.getAttribute('role')).toBe('tooltip');
    expect(b.getAttribute('aria-describedby')).toBe(tip.id);
    enter(b);
    vi.advanceTimersByTime(499);
    expect(tip.dataset.state).toBe('closed');
    vi.advanceTimersByTime(1);
    expect(tip.dataset.state).toBe('open');
    expect(tip.hasAttribute('data-instant')).toBe(false);
    leave(b);
    expect(tip.dataset.state).toBe('closed');
  });

  test('moving to the next control switches at once, until 800 ms without a tip', () => {
    const { buttons, tips } = setup(3);
    buttons.forEach((b, i) => made.push(tooltip(b, { tip: () => tips[i] })));
    enter(at(buttons, 0));
    vi.advanceTimersByTime(500);
    leave(at(buttons, 0));
    enter(at(buttons, 1));
    expect(at(tips, 1).dataset.state).toBe('open');
    expect(at(tips, 1).hasAttribute('data-instant')).toBe(true);
    leave(at(buttons, 1));
    vi.advanceTimersByTime(801);
    enter(at(buttons, 2));
    expect(at(tips, 2).dataset.state).toBe('closed');
  });

  test('a press or Escape hides it until the pointer comes back', () => {
    const { buttons, tips } = setup();
    const [b, tip] = [at(buttons, 0), at(tips, 0)];
    made.push(tooltip(b, { tip: () => tip }));
    enter(b);
    vi.advanceTimersByTime(500);
    b.dispatchEvent(new PointerEvent('pointerdown'));
    expect(tip.dataset.state).toBe('closed');
    vi.advanceTimersByTime(1000);
    expect(tip.dataset.state).toBe('closed');
    leave(b);
    vi.advanceTimersByTime(1000);
    enter(b);
    vi.advanceTimersByTime(500);
    expect(tip.dataset.state).toBe('open');
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(tip.dataset.state).toBe('closed');
  });

  test('touch shows nothing; a disabled control (aria-disabled) still gets its tip', () => {
    const { buttons, tips } = setup();
    const [b, tip] = [at(buttons, 0), at(tips, 0)];
    b.setAttribute('aria-disabled', 'true');
    made.push(tooltip(b, { tip: () => tip }));
    enter(b, 'touch');
    vi.advanceTimersByTime(600);
    expect(tip.dataset.state).toBe('closed');
    enter(b);
    vi.advanceTimersByTime(500);
    expect(tip.dataset.state).toBe('open');
  });

  test('one tip for many controls: its text is set on show, and nothing is described', () => {
    const { buttons, tips } = setup(2);
    const shared = at(tips, 0);
    buttons.forEach((b) =>
      made.push(
        tooltip(b, {
          tip: () => shared,
          describe: false,
          onShow: (tip) => {
            tip.textContent = b.textContent;
          },
        }),
      ),
    );
    expect(at(buttons, 0).hasAttribute('aria-describedby')).toBe(false);
    enter(at(buttons, 1));
    vi.advanceTimersByTime(500);
    expect(shared.textContent).toBe('B1');
    expect(shared.dataset.state).toBe('open');
  });
});
