import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { matchParts, searchField } from './search-field.ts';

let input: HTMLInputElement;
beforeEach(() => {
  document.body.innerHTML = '<div id="layer"><input id="q" /></div>';
  input = document.getElementById('q') as HTMLInputElement;
});
afterEach(() => {
  document.body.innerHTML = '';
});
const type = (text: string): void => {
  input.value = text;
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
};
const key = (k: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  input.dispatchEvent(event);
  return event;
};

describe('search field', () => {
  test('tells each change, never mid-composition; data-empty follows the text', () => {
    const search = vi.fn();
    searchField(input, { onSearch: search });
    expect(input.hasAttribute('data-empty')).toBe(true);
    type('ban');
    expect(search).toHaveBeenLastCalledWith('ban');
    expect(input.hasAttribute('data-empty')).toBe(false);
    input.value = 'banか';
    input.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    expect(search).toHaveBeenCalledTimes(1);
    input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
    expect(search).toHaveBeenLastCalledWith('banか');
  });

  test('Escape clears first, then asks to close; the layer around never hears it', () => {
    const search = vi.fn();
    const escape = vi.fn();
    const outer = vi.fn();
    document.getElementById('layer')?.addEventListener('keydown', outer);
    searchField(input, { onSearch: search, onEscape: escape });
    type('ban');
    expect(key('Escape').defaultPrevented).toBe(true);
    expect(input.value).toBe('');
    expect(search).toHaveBeenLastCalledWith('');
    expect(escape).not.toHaveBeenCalled();
    key('Escape');
    expect(escape).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });

  test('escape: clear clears and asks at once; pass leaves Escape alone', () => {
    const escape = vi.fn();
    const field = searchField(input, { escape: 'clear', onEscape: escape });
    type('ban');
    key('Escape');
    expect(input.value).toBe('');
    expect(escape).toHaveBeenCalledTimes(1);
    field.update({ escape: 'pass', onEscape: escape });
    type('ban');
    expect(key('Escape').defaultPrevented).toBe(false);
    expect(input.value).toBe('ban');
  });

  test('Down dives and Enter submits, only when asked for', () => {
    const dive = vi.fn();
    const submit = vi.fn();
    const field = searchField(input, {});
    expect(key('ArrowDown').defaultPrevented).toBe(false);
    field.update({ onDive: dive, onSubmit: submit });
    type('fig');
    expect(key('ArrowDown').defaultPrevented).toBe(true);
    key('Enter');
    expect(dive).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith('fig');
  });

  test('clear() empties it and says so; dispose stops it', () => {
    const search = vi.fn();
    const field = searchField(input, { onSearch: search });
    type('x');
    field.clear();
    expect(search).toHaveBeenLastCalledWith('');
    field.dispose();
    type('y');
    expect(search).toHaveBeenCalledTimes(2);
  });
});

describe('matchParts', () => {
  test('splits around the first match, ignoring case and the query’s spaces', () => {
    expect(matchParts('Banana', 'ban')).toEqual(['', 'Ban', 'ana']);
    expect(matchParts('Blueberry', ' BER ')).toEqual(['Blue', 'ber', 'ry']);
    expect(matchParts('Fig', '')).toEqual(['Fig', '', '']);
    expect(matchParts('Fig', 'z')).toBeNull();
  });
});
