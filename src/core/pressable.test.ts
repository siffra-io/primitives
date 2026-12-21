import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { pressable, type PressEvent } from './pressable.ts';

let el: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = '<button type="button">Before</button><div id="it" tabindex="0">It</div>';
  el = document.getElementById('it') as HTMLElement;
});
afterEach(() => {
  document.body.innerHTML = '';
});

const pointer = (type: string, init: PointerEventInit = {}): void => {
  const target = type === 'pointerup' || type === 'pointercancel' ? document.body : el;
  target.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0, ...init }),
  );
};
const key = (type: 'keydown' | 'keyup', k: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? el).dispatchEvent(event);
  return event;
};
const has = (name: string): boolean => el.hasAttribute(name);

describe('hover', () => {
  test('a mouse or pen over it is hovered; leaving takes it away', () => {
    const hover = vi.fn();
    pressable(el, { onHoverChange: hover });
    pointer('pointerenter');
    expect(has('data-hovered')).toBe(true);
    pointer('pointerleave');
    expect(has('data-hovered')).toBe(false);
    pointer('pointerenter', { pointerType: 'pen' });
    expect(has('data-hovered')).toBe(true);
    expect(hover.mock.calls).toEqual([[true], [false], [true]]);
  });

  test('touch never hovers', () => {
    pressable(el);
    pointer('pointerenter', { pointerType: 'touch' });
    expect(has('data-hovered')).toBe(false);
  });
});

describe('pressing with a pointer', () => {
  test('down shows pressed; up over it presses once and the click after it is not a second press', () => {
    const calls: string[] = [];
    pressable(el, {
      onPressStart: (p) => calls.push(`start ${p.source}`),
      onPressEnd: (p) => calls.push(`end ${p.source}`),
      onPress: (p) => calls.push(`press ${p.source}`),
    });
    pointer('pointerenter');
    pointer('pointerdown');
    expect(has('data-pressed')).toBe(true);
    pointer('pointerup');
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    expect(has('data-pressed')).toBe(false);
    expect(calls).toEqual(['start mouse', 'end mouse', 'press mouse']);
  });

  test('sliding off while held drops the look, sliding back brings it back; let go outside does not press', () => {
    const press = vi.fn();
    pressable(el, { onPress: press });
    pointer('pointerenter');
    pointer('pointerdown');
    pointer('pointerleave');
    expect(has('data-pressed')).toBe(false);
    pointer('pointerenter');
    expect(has('data-pressed')).toBe(true);
    pointer('pointerleave');
    pointer('pointerup');
    expect(press).not.toHaveBeenCalled();
    expect(has('data-pressed')).toBe(false);
  });

  test('a cancelled pointer ends the press without pressing', () => {
    const press = vi.fn();
    const end = vi.fn();
    pressable(el, { onPress: press, onPressEnd: end });
    pointer('pointerdown');
    pointer('pointercancel');
    expect(end).toHaveBeenCalledOnce();
    expect(press).not.toHaveBeenCalled();
  });

  test('only the main button presses', () => {
    const start = vi.fn();
    pressable(el, { onPressStart: start });
    pointer('pointerdown', { button: 2 });
    expect(start).not.toHaveBeenCalled();
    expect(has('data-pressed')).toBe(false);
  });

  test('touch presses and reports touch', () => {
    const press = vi.fn<(p: PressEvent) => void>();
    pressable(el, { onPress: press });
    pointer('pointerdown', { pointerType: 'touch' });
    pointer('pointerup', { pointerType: 'touch' });
    expect(press.mock.calls[0]?.[0].source).toBe('touch');
  });

  test('the modifiers held come as words', () => {
    const press = vi.fn<(p: PressEvent) => void>();
    pressable(el, { onPress: press });
    pointer('pointerdown', { shiftKey: true });
    pointer('pointerup', { shiftKey: true, altKey: true });
    expect(press.mock.calls[0]?.[0].modifiers).toMatchObject({ extend: true, alt: true });
  });
});

describe('pressing with the keyboard', () => {
  test('Space and Enter show pressed while held and press on let go', () => {
    const press = vi.fn<(p: PressEvent) => void>();
    pressable(el, { onPress: press });
    el.focus();
    for (const k of [' ', 'Enter']) {
      const down = key('keydown', k);
      expect(down.defaultPrevented).toBe(true);
      expect(has('data-pressed')).toBe(true);
      key('keydown', k, { repeat: true });
      key('keyup', k);
      expect(has('data-pressed')).toBe(false);
    }
    expect(press.mock.calls.map((c) => c[0].source)).toEqual(['keyboard', 'keyboard']);
  });

  test('focus leaving while a key holds it ends the press without pressing', () => {
    const press = vi.fn();
    pressable(el, { onPress: press });
    el.focus();
    key('keydown', ' ');
    el.blur();
    expect(has('data-pressed')).toBe(false);
    key('keyup', ' ');
    expect(press).not.toHaveBeenCalled();
  });

  test('Ctrl+Enter is a press that carries Ctrl, even when Ctrl is let go first; Alt is the system’s', () => {
    const press = vi.fn<(p: PressEvent) => void>();
    pressable(el, { onPress: press });
    el.focus();
    key('keydown', 'Enter', { ctrlKey: true, metaKey: true });
    key('keyup', 'Enter');
    expect(press).toHaveBeenCalledOnce();
    expect(press.mock.calls[0]?.[0].modifiers.add).toBe(true);
    key('keydown', 'Enter', { altKey: true });
    key('keyup', 'Enter', { altKey: true });
    expect(press).toHaveBeenCalledOnce();
  });

  test('a button with no onPress keeps its own click', async () => {
    document.body.innerHTML = '<button type="button" id="b">Go</button>';
    const button = document.getElementById('b') as HTMLButtonElement;
    const click = vi.fn();
    button.addEventListener('click', click);
    pressable(button);
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(click).toHaveBeenCalledOnce();
  });

  test('a button with onPress presses once on Space, never twice', async () => {
    document.body.innerHTML = '<button type="button" id="b">Go</button>';
    const button = document.getElementById('b') as HTMLButtonElement;
    const press = vi.fn();
    pressable(button, { onPress: press });
    button.focus();
    await userEvent.keyboard('[Space]');
    await userEvent.keyboard('{Enter}');
    expect(press).toHaveBeenCalledTimes(2);
  });
});

describe('a click with nothing behind it', () => {
  test('presses, as a screen reader does', () => {
    const press = vi.fn<(p: PressEvent) => void>();
    pressable(el, { onPress: press });
    el.click();
    expect(press.mock.calls[0]?.[0].source).toBe('virtual');
  });
});

describe('focus-visible', () => {
  test('only from the keyboard', async () => {
    pressable(el);
    await userEvent.keyboard('{Tab}');
    await userEvent.keyboard('{Tab}');
    expect(document.activeElement).toBe(el);
    expect(has('data-focus-visible')).toBe(true);
    el.blur();
    expect(has('data-focus-visible')).toBe(false);
    await userEvent.click(el);
    expect(has('data-focus-visible')).toBe(false);
  });
});

describe('keepFocus', () => {
  test('a press leaves focus where it was', async () => {
    const before = document.querySelector('button') as HTMLButtonElement;
    before.focus();
    pressable(el, { keepFocus: true });
    await userEvent.click(el);
    expect(document.activeElement).toBe(before);
  });
});

describe('disabled', () => {
  test('shows nothing, presses nothing, and says so', () => {
    const press = vi.fn();
    const handle = pressable(el, { onPress: press, disabled: true });
    expect(has('data-disabled')).toBe(true);
    expect(el.getAttribute('aria-disabled')).toBe('true');
    pointer('pointerenter');
    pointer('pointerdown');
    pointer('pointerup');
    el.click();
    el.focus();
    key('keydown', 'Enter');
    key('keyup', 'Enter');
    expect(press).not.toHaveBeenCalled();
    expect(has('data-hovered') || has('data-pressed')).toBe(false);
    handle.update({ disabled: false });
    expect(has('data-disabled')).toBe(false);
    expect(el.hasAttribute('aria-disabled')).toBe(false);
  });

  test('turning disabled on takes the states away', () => {
    const handle = pressable(el);
    pointer('pointerenter');
    pointer('pointerdown');
    handle.update({ disabled: true });
    expect(has('data-hovered') || has('data-pressed')).toBe(false);
  });
});

test('dispose takes every listener and attribute away', () => {
  const press = vi.fn();
  const handle = pressable(el, { onPress: press });
  pointer('pointerenter');
  handle.dispose();
  expect(has('data-hovered')).toBe(false);
  el.click();
  expect(press).not.toHaveBeenCalled();
});
