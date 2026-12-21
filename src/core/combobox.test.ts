import { afterEach, describe, expect, test, vi } from 'vitest';
import { combobox, type Combobox } from './combobox.ts';

let made: Combobox[] = [];
afterEach(() => {
  for (const c of made) c.dispose();
  made = [];
  document.body.innerHTML = '';
});
const setup = (): { input: HTMLInputElement; list: HTMLElement; rows: HTMLElement[] } => {
  document.body.innerHTML = `<input id="q" /><div id="l"><div>Grid</div><div aria-disabled="true">Chart</div><div>Table</div></div>`;
  const input = document.getElementById('q') as HTMLInputElement;
  const list = document.getElementById('l') as HTMLElement;
  return { input, list, rows: [...list.children] as HTMLElement[] };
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

describe('combobox', () => {
  test('ARIA ties the field to its list and names the highlight', () => {
    const { input, list, rows } = setup();
    made.push(combobox(input, list, { items: () => rows }));
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-controls')).toBe(list.id);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    expect(list.getAttribute('role')).toBe('listbox');
    expect(at(rows, 0).getAttribute('role')).toBe('option');
    key(input, 'ArrowDown');
    expect(input.getAttribute('aria-activedescendant')).toBe(at(rows, 0).id);
    expect(at(rows, 0).getAttribute('aria-selected')).toBe('true');
  });

  test('↑ ↓ wrap past disabled choices; Home and letters stay the field’s; Enter picks', () => {
    const { input, list, rows } = setup();
    const pick = vi.fn();
    made.push(combobox(input, list, { items: () => rows, onPick: pick }));
    key(input, 'ArrowDown');
    key(input, 'ArrowDown');
    expect(at(rows, 2).hasAttribute('data-highlighted')).toBe(true);
    key(input, 'ArrowDown');
    expect(at(rows, 0).hasAttribute('data-highlighted')).toBe(true);
    expect(key(input, 'Home').defaultPrevented).toBe(false);
    expect(key(input, 'g').defaultPrevented).toBe(false);
    key(input, 'Enter');
    expect(pick).toHaveBeenCalledWith(0, 'keyboard');
  });

  test('other pick keys; Escape only when listened for', () => {
    const { input, list, rows } = setup();
    const pick = vi.fn();
    const escape = vi.fn();
    const c = combobox(input, list, { items: () => rows, onPick: pick, pickKeys: ['Tab'] });
    made.push(c);
    c.highlight(2);
    expect(key(input, 'Enter').defaultPrevented).toBe(false);
    key(input, 'Tab');
    expect(pick).toHaveBeenCalledWith(2, 'keyboard');
    expect(key(input, 'Escape').defaultPrevented).toBe(false);
    c.update({ items: () => rows, onEscape: escape });
    expect(key(input, 'Escape').defaultPrevented).toBe(true);
    expect(escape).toHaveBeenCalled();
  });

  test('the pointer highlights only once it moves; a click picks and keeps focus in the field', () => {
    const { input, list, rows } = setup();
    const pick = vi.fn();
    made.push(combobox(input, list, { items: () => rows, onPick: pick }));
    at(rows, 2).dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
    expect(at(rows, 2).hasAttribute('data-highlighted')).toBe(false);
    at(rows, 2).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, movementY: 3 }));
    expect(at(rows, 2).hasAttribute('data-highlighted')).toBe(true);
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    at(rows, 2).dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    at(rows, 1).click();
    expect(pick).not.toHaveBeenCalled();
    at(rows, 2).click();
    expect(pick).toHaveBeenCalledWith(2, 'pointer');
  });

  test('closed: the keys are the field’s and nothing is named', () => {
    const { input, list, rows } = setup();
    const c = combobox(input, list, { items: () => rows, open: false });
    made.push(c);
    expect(key(input, 'ArrowDown').defaultPrevented).toBe(false);
    expect(input.getAttribute('aria-expanded')).toBe('false');
  });

  test('listen: false leaves the keys to the host, which hands them over with key()', () => {
    const { input, list, rows } = setup();
    const pick = vi.fn();
    const c = combobox(input, list, { items: () => rows, onPick: pick, listen: false, pickKeys: ['Tab'] });
    made.push(c);
    expect(key(input, 'ArrowDown').defaultPrevented).toBe(false);
    expect(c.active()).toBe(-1);
    const down = new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true });
    expect(c.key(down)).toBe(true);
    expect(c.active()).toBe(0);
    expect(c.key(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }))).toBe(false);
    expect(c.key(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }))).toBe(true);
    expect(pick).toHaveBeenCalledWith(0, 'keyboard');
  });

  test('an empty list leaves the arrows to the field; dispose puts the field back as it was', () => {
    const { input, list } = setup();
    input.setAttribute('aria-autocomplete', 'inline');
    const c = combobox(input, list, { items: () => [] });
    expect(key(input, 'ArrowDown').defaultPrevented).toBe(false);
    c.dispose();
    expect(input.hasAttribute('role')).toBe(false);
    expect(input.hasAttribute('aria-controls')).toBe(false);
    expect(input.getAttribute('aria-autocomplete')).toBe('inline');
  });

  test('pointer: none moves no highlight, and a click still picks', () => {
    const { input, list, rows } = setup();
    const pick = vi.fn();
    made.push(combobox(input, list, { items: () => rows, onPick: pick, pointer: 'none' }));
    at(rows, 2).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, movementX: 3 }));
    expect(at(rows, 2).hasAttribute('data-highlighted')).toBe(false);
    at(rows, 2).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(pick).toHaveBeenCalledWith(2, 'pointer');
  });
});
