import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { menu, type Menu } from './menu.ts';

let made: Menu[] = [];
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const m of made) m.dispose(false);
  made = [];
  vi.useRealTimers();
  document.body.innerHTML = '';
});
const setup = (): { el: HTMLElement; rows: HTMLElement[] } => {
  document.body.innerHTML = `<button id="origin">Open</button><div id="m">
    <div role="menuitem">Cut</div><div role="menuitem">Copy</div>
    <div role="menuitem" aria-disabled="true">Paste</div><div role="menuitem" aria-haspopup="menu">Sort</div></div>`;
  const el = document.getElementById('m') as HTMLElement;
  return { el, rows: [...el.querySelectorAll<HTMLElement>('[role=menuitem]')] };
};
const key = (el: HTMLElement, k: string): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
const at = (rows: HTMLElement[], i: number): HTMLElement => {
  const row = rows[i];
  if (!row) throw new Error(`no row ${String(i)}`);
  return row;
};

describe('menu', () => {
  test('keys move one highlight past disabled rows, wrapping; Enter picks', () => {
    const { el, rows } = setup();
    const action = vi.fn();
    made.push(menu(el, { items: () => rows, onAction: action, start: 0 }));
    expect(el.getAttribute('role')).toBe('menu');
    expect(el.getAttribute('aria-activedescendant')).toBe(at(rows, 0).id);
    key(el, 'ArrowDown');
    key(el, 'ArrowDown');
    expect(at(rows, 3).hasAttribute('data-highlighted')).toBe(true);
    key(el, 'ArrowDown');
    expect(at(rows, 0).hasAttribute('data-highlighted')).toBe(true);
    key(el, 'ArrowDown');
    key(el, 'Enter');
    expect(action).toHaveBeenCalledWith(1, 'keyboard');
  });

  test('typing a first letter moves there; every key stays in the menu', () => {
    const { el, rows } = setup();
    const outside = vi.fn();
    document.body.addEventListener('keydown', outside);
    made.push(menu(el, { items: () => rows }));
    key(el, 's');
    expect(at(rows, 3).hasAttribute('data-highlighted')).toBe(true);
    key(el, 'x');
    expect(outside).not.toHaveBeenCalled();
  });

  test('the pointer moves the highlight and a click picks; a disabled row does nothing', () => {
    const { el, rows } = setup();
    const action = vi.fn();
    made.push(menu(el, { items: () => rows, onAction: action }));
    at(rows, 1).dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    expect(at(rows, 1).hasAttribute('data-highlighted')).toBe(true);
    el.dispatchEvent(new PointerEvent('pointerleave'));
    expect(at(rows, 1).hasAttribute('data-highlighted')).toBe(false);
    at(rows, 2).click();
    expect(action).not.toHaveBeenCalled();
    at(rows, 0).click();
    expect(action).toHaveBeenCalledWith(0, 'pointer');
  });

  test('a submenu opens after resting 120 ms, or with →; resting on another row closes it', () => {
    const { el, rows } = setup();
    const sub = vi.fn();
    const subClose = vi.fn();
    made.push(menu(el, { items: () => rows, onSubmenu: sub, onSubmenuClose: subClose }));
    at(rows, 3).dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    vi.advanceTimersByTime(119);
    expect(sub).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(sub).toHaveBeenCalledWith(3, false);
    at(rows, 0).dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    vi.advanceTimersByTime(120);
    expect(subClose).toHaveBeenCalled();
    made[0]?.highlight(3);
    key(el, 'ArrowRight');
    expect(sub).toHaveBeenLastCalledWith(3, true);
  });

  test('the safe path: cutting the corner toward the open submenu crosses rows without touching them', () => {
    const { el, rows } = setup();
    const sub = document.createElement('div');
    sub.getBoundingClientRect = () => new DOMRect(100, 60, 100, 100);
    document.body.append(sub);
    const opened = vi.fn();
    const closed = vi.fn();
    const m = menu(el, {
      items: () => rows,
      onSubmenu: opened,
      onSubmenuClose: closed,
      submenuElement: () => sub,
    });
    made.push(m);
    const move = (row: HTMLElement, x: number, y: number): void => {
      row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
    };
    move(at(rows, 3), 50, 70);
    vi.advanceTimersByTime(120);
    expect(opened).toHaveBeenCalledWith(3, false);
    move(at(rows, 3), 52, 70);
    // Inside the triangle from (52, 70) to the submenu's left edge: row 0 is crossed, not highlighted.
    move(at(rows, 0), 60, 74);
    expect(m.active()).toBe(3);
    vi.advanceTimersByTime(200);
    expect(closed).not.toHaveBeenCalled();
    // Out of it: the row under the pointer counts again.
    move(at(rows, 0), 60, 20);
    expect(m.active()).toBe(0);
    vi.advanceTimersByTime(120);
    expect(closed).toHaveBeenCalled();
  });

  test('the safe path lasts 400 ms: a pointer that stops on a crossed row gets it after that', () => {
    const { el, rows } = setup();
    const sub = document.createElement('div');
    sub.getBoundingClientRect = () => new DOMRect(100, 60, 100, 100);
    document.body.append(sub);
    const m = menu(el, { items: () => rows, onSubmenu: () => undefined, submenuElement: () => sub });
    made.push(m);
    at(rows, 3).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 50, clientY: 70 }));
    vi.advanceTimersByTime(120);
    at(rows, 3).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 51, clientY: 70 }));
    at(rows, 0).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: 60, clientY: 74 }));
    expect(m.active()).toBe(3);
    vi.advanceTimersByTime(400);
    expect(m.active()).toBe(0);
  });

  test('Escape, a press outside, Tab and ← in a submenu ask to close', () => {
    const { el, rows } = setup();
    const close = vi.fn();
    made.push(menu(el, { items: () => rows, onClose: close, submenu: true }));
    key(el, 'Escape');
    expect(close).toHaveBeenLastCalledWith('escape');
    document.getElementById('origin')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(close).toHaveBeenLastCalledWith('outside');
    key(el, 'Tab');
    expect(close).toHaveBeenLastCalledWith('tab');
    key(el, 'ArrowLeft');
    expect(close).toHaveBeenLastCalledWith('left');
  });

  test('with a search field, typing and Home are the field’s; ↓ and Enter still move and pick', () => {
    const { el, rows } = setup();
    const input = document.createElement('input');
    el.prepend(input);
    const action = vi.fn();
    made.push(menu(el, { items: () => rows, onAction: action, typeahead: false, start: 0 }));
    expect(key(input, 'c').defaultPrevented).toBe(false);
    expect(key(input, 'Home').defaultPrevented).toBe(false);
    expect(key(input, ' ').defaultPrevented).toBe(false);
    key(input, 'ArrowDown');
    key(input, 'Enter');
    expect(action).toHaveBeenCalledWith(1, 'keyboard');
    expect(input.getAttribute('aria-activedescendant')).toBe(at(rows, 1).id);
  });
});
