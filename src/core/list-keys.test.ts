import { afterEach, describe, expect, test, vi } from 'vitest';
import { listFocus, listKeys, type ListKeysOptions } from './list-keys.ts';

const key = (k: string, init: KeyboardEventInit = {}): KeyboardEvent =>
  new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
const FRUIT = ['Apple', 'Banana', 'Cherry', 'Damson', 'Blueberry', 'Avocado'];
const at = (options: Partial<ListKeysOptions>, k: string, from: number, init?: KeyboardEventInit) =>
  listKeys({ count: FRUIT.length, ...options }).move(key(k, init), from);

describe('a list', () => {
  test('Down and Up move one; from nothing, Down starts first and Up last; they wrap', () => {
    expect(at({}, 'ArrowDown', 1)).toMatchObject({ index: 2, key: 'next', wrapped: false, blocked: false });
    expect(at({}, 'ArrowUp', 1)).toMatchObject({ index: 0, key: 'previous' });
    expect(at({}, 'ArrowDown', -1)).toMatchObject({ index: 0 });
    expect(at({}, 'ArrowUp', -1)).toMatchObject({ index: 5 });
    expect(at({}, 'ArrowDown', 5)).toMatchObject({ index: 0, wrapped: true });
    expect(at({}, 'ArrowUp', 0)).toMatchObject({ index: 5, wrapped: true });
  });

  test('without wrap, the ends block', () => {
    expect(at({ wrap: false }, 'ArrowDown', 5)).toMatchObject({ index: 5, blocked: true });
  });

  test('the layout decides which arrows are the list’s', () => {
    expect(at({}, 'ArrowRight', 1)).toBeNull();
    expect(at({ layout: 'horizontal' }, 'ArrowRight', 1)).toMatchObject({ index: 2 });
    expect(at({ layout: 'horizontal' }, 'ArrowDown', 1)).toBeNull();
    expect(at({ layout: 'both' }, 'ArrowDown', 1)).toMatchObject({ index: 2 });
    expect(at({ layout: 'both' }, 'ArrowLeft', 1)).toMatchObject({ index: 0 });
  });

  test('disabled items are skipped, and counted; all disabled blocks', () => {
    const disabled = (i: number): boolean => i === 2 || i === 3;
    expect(at({ disabled }, 'ArrowDown', 1)).toMatchObject({ index: 4, skipped: 2 });
    expect(at({ disabled }, 'ArrowUp', 4)).toMatchObject({ index: 1, skipped: 2 });
    expect(at({ disabled: (i) => i === 0 }, 'Home', 3)).toMatchObject({ index: 1, key: 'first', skipped: 1 });
    expect(at({ disabled: (i) => i !== 1 }, 'ArrowDown', 1)).toMatchObject({ index: 1, blocked: true });
  });

  test('Home, End, PageUp and PageDown', () => {
    expect(at({}, 'End', 1)).toMatchObject({ index: 5, key: 'last' });
    expect(at({}, 'Home', 4)).toMatchObject({ index: 0, key: 'first' });
    expect(at({ page: 3 }, 'PageDown', 1)).toMatchObject({ index: 4, key: 'page' });
    expect(at({ page: 3 }, 'PageDown', 4)).toMatchObject({ index: 5 });
    expect(at({ page: 3 }, 'PageUp', 2)).toMatchObject({ index: 0 });
    expect(at({ page: 3, disabled: (i) => i === 4 }, 'PageDown', 1)).toMatchObject({ index: 5 });
  });

  test('keys with Alt, or Ctrl on an arrow, are not the list’s', () => {
    expect(at({}, 'ArrowDown', 1, { altKey: true })).toBeNull();
    expect(at({}, 'ArrowDown', 1, { ctrlKey: true })).toBeNull();
    expect(at({}, 'x', 1)).toBeNull();
  });
});

describe('typing finds', () => {
  const label = (i: number): string => FRUIT[i] ?? '';

  test('a letter goes to the next item starting with it, the same letter again to the one after', () => {
    const keys = listKeys({ count: FRUIT.length, label });
    expect(keys.move(key('b'), 0)).toMatchObject({ index: 1, key: 'type', typed: 'b' });
    expect(keys.move(key('b'), 1)).toMatchObject({ index: 4, typed: 'bb' });
    expect(keys.move(key('b'), 4)).toMatchObject({ index: 1 });
  });

  test('more letters narrow; nothing matching blocks; it clears after a second', () => {
    vi.useFakeTimers();
    const keys = listKeys({ count: FRUIT.length, label });
    expect(keys.move(key('a'), -1)).toMatchObject({ index: 0 });
    expect(keys.move(key('v'), 0)).toMatchObject({ index: 5, typed: 'av' });
    expect(keys.move(key('z'), 5)).toMatchObject({ index: 5, blocked: true, typed: 'avz' });
    vi.advanceTimersByTime(1000);
    expect(keys.typed()).toBe('');
    vi.useRealTimers();
  });

  test('a space is a letter only once something has been typed', () => {
    const keys = listKeys({ count: 2, label: (i) => ['New York', 'Newark'][i] ?? '' });
    expect(keys.move(key(' '), 0)).toBeNull();
    keys.move(key('n'), -1);
    keys.move(key('e'), 0);
    keys.move(key('w'), 0);
    expect(keys.move(key(' '), 0)).toMatchObject({ index: 0, typed: 'new ' });
  });

  test('disabled items are never found', () => {
    expect(listKeys({ count: 6, label, disabled: (i) => i === 1 }).move(key('b'), 0)).toMatchObject({ index: 4 });
  });
});

describe('a grid', () => {
  // 3 columns: 0 1 2 / 3 4 5 / 6 7
  const g = { count: 8, layout: 'grid' as const, columns: 3 };
  test('arrows follow the rows and columns, and stop at the edges', () => {
    expect(at(g, 'ArrowRight', 0)).toMatchObject({ index: 1 });
    expect(at(g, 'ArrowDown', 1)).toMatchObject({ index: 4, key: 'down' });
    expect(at(g, 'ArrowUp', 4)).toMatchObject({ index: 1, key: 'up' });
    expect(at(g, 'ArrowRight', 2)).toMatchObject({ index: 2, blocked: true });
    expect(at(g, 'ArrowDown', 5)).toMatchObject({ index: 5, blocked: true });
  });

  test('with wrap, the same row and the same column come round', () => {
    expect(at({ ...g, wrap: true }, 'ArrowRight', 2)).toMatchObject({ index: 0, wrapped: true });
    expect(at({ ...g, wrap: true }, 'ArrowRight', 7)).toMatchObject({ index: 6, wrapped: true });
    expect(at({ ...g, wrap: true }, 'ArrowUp', 1)).toMatchObject({ index: 7, wrapped: true });
    expect(at({ ...g, wrap: true }, 'ArrowDown', 5)).toMatchObject({ index: 2, wrapped: true });
  });

  test('Home and End go to the row’s ends; with Ctrl, the grid’s', () => {
    expect(at(g, 'End', 3)).toMatchObject({ index: 5 });
    expect(at(g, 'Home', 5)).toMatchObject({ index: 3 });
    expect(at(g, 'End', 3, { ctrlKey: true })).toMatchObject({ index: 7 });
    expect(at(g, 'Home', 7, { ctrlKey: true })).toMatchObject({ index: 0 });
  });
});

describe('a grid of uneven rows', () => {
  // A month starting on a Wednesday: days 0..9 in a 7-column week, the first row from column 2.
  const month = {
    count: 10,
    layout: 'grid' as const,
    cell: (i: number) => ({ row: Math.floor((i + 2) / 7), col: (i + 2) % 7 }),
  };
  test('arrows keep the column; at an end the move is blocked with its direction, for the host to page', () => {
    expect(at(month, 'ArrowDown', 0)).toMatchObject({ index: 7 });
    expect(at(month, 'ArrowUp', 7)).toMatchObject({ index: 0 });
    expect(at(month, 'ArrowLeft', 5)).toMatchObject({ index: 5, blocked: true });
    expect(at({ ...month, flow: true }, 'ArrowLeft', 5)).toMatchObject({ index: 4 });
    expect(at({ ...month, flow: true }, 'ArrowRight', 9)).toMatchObject({ index: 9, key: 'next', blocked: true });
    expect(at(month, 'ArrowUp', 3)).toMatchObject({ index: 3, key: 'up', blocked: true });
    expect(at(month, 'ArrowLeft', 0)).toMatchObject({ index: 0, key: 'previous', blocked: true });
    expect(at(month, 'ArrowDown', 9)).toMatchObject({ index: 9, key: 'down', blocked: true });
    expect(at(month, 'Home', 3)).toMatchObject({ index: 0 });
    expect(at(month, 'End', 6)).toMatchObject({ index: 9 });
  });

  // A palette: an empty choice alone on top, then rows of 5, 5 and 3.
  const rows = [1, 5, 5, 3];
  const palette = {
    count: 14,
    layout: 'grid' as const,
    cell: (i: number) => {
      let left = i;
      for (const [row, length] of rows.entries()) {
        if (left < length) return { row, col: left };
        left -= length;
      }
      return { row: 0, col: 0 };
    },
  };
  test('a shorter row gives its nearest; the item alone on top is reached from any column', () => {
    expect(at(palette, 'ArrowDown', 0)).toMatchObject({ index: 1 });
    expect(at(palette, 'ArrowUp', 4)).toMatchObject({ index: 0 });
    expect(at(palette, 'ArrowDown', 10)).toMatchObject({ index: 13 });
    expect(at(palette, 'ArrowRight', 0)).toMatchObject({ index: 0, blocked: true });
    expect(at(palette, 'ArrowRight', 5)).toMatchObject({ index: 5, blocked: true });
    expect(at({ ...palette, wrap: true }, 'ArrowRight', 5)).toMatchObject({ index: 1, wrapped: true });
    expect(at({ ...palette, wrap: true }, 'ArrowDown', 13)).toMatchObject({ index: 0, wrapped: true });
  });

  test('disabled cells: passed along the row, and down the column', () => {
    const off = (i: number): boolean => i === 2 || i === 7;
    expect(at({ ...palette, disabled: off }, 'ArrowRight', 1)).toMatchObject({ index: 3, skipped: 1 });
    expect(at({ ...palette, disabled: off }, 'ArrowDown', 2 - 0)).toMatchObject({ index: 7 - 0 + 5, skipped: 1 });
  });
});

describe('on elements', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });
  const make = (): HTMLElement[] => {
    document.body.innerHTML = `<div id="list">${FRUIT.map(
      (f, i) => `<button id="f${String(i)}" ${f === 'Cherry' ? 'aria-disabled="true"' : ''}>${f}</button>`,
    ).join('')}</div>`;
    return [...document.querySelectorAll('button')];
  };

  test('roving: one Tab stop, the arrows move focus, disabled is passed over, a focused item is active', () => {
    const items = make();
    const list = document.getElementById('list') as HTMLElement;
    const moved = vi.fn();
    const handle = listFocus(list, { items: () => items, onMove: moved });
    expect(items.map((b) => b.tabIndex)).toEqual([0, -1, -1, -1, -1, -1]);
    items[1]?.focus();
    expect(handle.active()).toBe(1);
    const down = key('ArrowDown');
    items[1]?.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(items[3]);
    expect(items[3]?.hasAttribute('data-active')).toBe(true);
    expect(items.map((b) => b.tabIndex)).toEqual([-1, -1, -1, 0, -1, -1]);
    expect(moved).toHaveBeenLastCalledWith(3, expect.objectContaining({ skipped: 1 }));
    items[3]?.dispatchEvent(key('a'));
    expect(document.activeElement).toBe(items[5]);
    handle.dispose();
  });

  test('roving: items that arrive after the container still leave one Tab stop, the first enabled one', async () => {
    document.body.innerHTML = '<div id="list"></div>';
    const list = document.getElementById('list') as HTMLElement;
    const items: HTMLElement[] = [];
    const handle = listFocus(list, { items: () => items });
    // As a framework does: the container first, then its items.
    for (const [i, f] of ['Cherry', 'Damson', 'Fig'].entries()) {
      const b = document.createElement('span');
      b.textContent = f;
      if (i === 0) b.setAttribute('aria-disabled', 'true');
      list.append(b);
      items.push(b);
    }
    await Promise.resolve();
    expect(items.map((b) => b.tabIndex)).toEqual([-1, 0, -1]);
    handle.dispose();
  });

  test('virtual: focus stays; the container names the active item; a blocked key is told', () => {
    const items = make();
    const list = document.getElementById('list') as HTMLElement;
    const blocked = vi.fn();
    const handle = listFocus(list, { items: () => items, focus: 'virtual', wrap: false, onBlocked: blocked });
    list.tabIndex = 0;
    list.focus();
    list.dispatchEvent(key('ArrowDown'));
    expect(document.activeElement).toBe(list);
    expect(list.getAttribute('aria-activedescendant')).toBe('f0');
    list.dispatchEvent(key('End'));
    list.dispatchEvent(key('ArrowDown'));
    expect(blocked).toHaveBeenCalledWith(expect.objectContaining({ index: 5, blocked: true }));
    handle.dispose();
    list.dispatchEvent(key('Home'));
    expect(handle.active()).toBe(5);
  });
});
