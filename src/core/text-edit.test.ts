import { afterEach, describe, expect, test, vi } from 'vitest';
import { textEdit, type EditTarget, type TextEdit } from './text-edit.ts';

let made: TextEdit<EditTarget>[] = [];
afterEach(() => {
  for (const t of made) t.dispose();
  made = [];
  document.body.innerHTML = '';
});

const setup = (tag: 'input' | 'textarea' = 'input') => {
  document.body.innerHTML = `<${tag} id="f"></${tag}><button id="out">out</button>`;
  const field = document.getElementById('f') as HTMLInputElement;
  const edit = textEdit<EditTarget>({ field: () => field });
  made.push(edit);
  return { field, edit };
};
const target = (over: Partial<EditTarget> = {}) => {
  const save = vi.fn<EditTarget['save']>(() => undefined);
  const done = vi.fn<EditTarget['done']>();
  return { t: { original: 'North', save, done, ...over }, save, done };
};
const key = (el: HTMLElement, k: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(e);
  return e;
};
const type = (field: HTMLInputElement, text: string): void => {
  field.value = text;
  field.dispatchEvent(new InputEvent('input', { bubbles: true }));
};

describe('text edit', () => {
  test('opens three ways: emptied, all selected, caret at the end; focus is in the field', () => {
    const { field, edit } = setup();
    const { t } = target();
    edit.open(t, 'replace');
    expect(field.value).toBe('');
    expect(document.activeElement).toBe(field);
    expect(field.hasAttribute('data-editing')).toBe(true);
    edit.cancel();
    edit.open(t, 'all');
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 5]);
    edit.cancel();
    edit.open(t, 'end');
    expect([field.selectionStart, field.selectionEnd]).toEqual([5, 5]);
  });

  test('Enter saves a changed text; an unchanged one ends without saving; Shift+Tab goes back', () => {
    const { field, edit } = setup();
    const { t, save, done } = target();
    edit.open(t, 'end');
    key(field, 'Enter');
    expect(save).not.toHaveBeenCalled();
    expect(done).toHaveBeenLastCalledWith({ by: 'enter', back: false, held: false }, false);
    edit.open(t, 'end');
    type(field, 'South');
    expect(field.hasAttribute('data-dirty')).toBe(true);
    key(field, 'Tab', { shiftKey: true });
    expect(save).toHaveBeenCalledWith('South');
    expect(done).toHaveBeenLastCalledWith({ by: 'tab', back: true, held: false }, true);
    expect(field.hasAttribute('data-editing')).toBe(false);
  });

  test('Escape cancels; a press outside saves', () => {
    const { field, edit } = setup();
    const { t, save, done } = target();
    edit.open(t, 'end');
    type(field, 'East');
    key(field, 'Escape');
    expect(save).not.toHaveBeenCalled();
    expect(done).toHaveBeenLastCalledWith({ by: 'escape' }, false);
    edit.open(t, 'end');
    type(field, 'West');
    document.getElementById('out')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(save).toHaveBeenCalledWith('West');
    expect(done).toHaveBeenLastCalledWith({ by: 'elsewhere' }, true);
  });

  test('a refused save stays open with its reason until the text changes', async () => {
    const { field, edit } = setup();
    const refused = vi.fn();
    const e2 = textEdit<EditTarget>({ field: () => field, onRefused: refused });
    edit.dispose();
    made.push(e2);
    const { t, done } = target({ save: (text) => (/^\d+$/.test(text) ? undefined : 'Must be a number') });
    e2.open(t, 'replace');
    type(field, 'abc');
    key(field, 'Enter');
    expect(done).not.toHaveBeenCalled();
    expect(field.hasAttribute('data-refused')).toBe(true);
    expect(refused).toHaveBeenLastCalledWith('Must be a number');
    type(field, '12');
    expect(field.hasAttribute('data-refused')).toBe(false);
    expect(refused).toHaveBeenLastCalledWith(null);
    key(field, 'Enter');
    expect(done).toHaveBeenCalledWith({ by: 'enter', back: false, held: false }, true);
    // An answer that comes later is waited for, and asked for once.
    const later = vi.fn(() => Promise.resolve<string | null>('Taken'));
    e2.open({ original: 'a', save: later, done }, 'end');
    type(field, 'b');
    key(field, 'Enter');
    key(field, 'Enter');
    expect(later).toHaveBeenCalledTimes(1);
    await Promise.resolve();
    expect(field.hasAttribute('data-refused')).toBe(true);
  });

  test('opened by typing, an arrow saves and moves on; F2 gives the arrows to the caret', () => {
    const { field, edit } = setup();
    const { t, done } = target();
    edit.open(t, 'replace');
    type(field, '7');
    key(field, 'ArrowDown');
    expect(done).toHaveBeenLastCalledWith({ by: 'arrow', direction: 'down', held: false }, true);
    edit.open(t, 'replace');
    key(field, 'F2');
    expect(key(field, 'ArrowLeft').defaultPrevented).toBe(false);
    expect(edit.target()).not.toBeNull();
    edit.cancel();
    edit.open(t, 'all');
    expect(key(field, 'ArrowRight').defaultPrevented).toBe(false);
  });

  test('several lines: Enter is a new line, Escape saves', () => {
    const { field, edit } = setup('textarea');
    const { t, save, done } = target({ lines: true, original: 'Ship by Fri' });
    edit.open(t, 'end');
    expect(key(field, 'Enter').defaultPrevented).toBe(false);
    type(field, 'Ship by Fri\ncall Dana first');
    key(field, 'Escape');
    expect(save).toHaveBeenCalledWith('Ship by Fri\ncall Dana first');
    expect(done).toHaveBeenLastCalledWith({ by: 'escape' }, true);
  });

  test('a key an IME composes with is the IME’s; data-composing while it does', () => {
    const { field, edit } = setup();
    const { t, done } = target();
    edit.open(t, 'end');
    field.dispatchEvent(new CompositionEvent('compositionstart'));
    expect(field.hasAttribute('data-composing')).toBe(true);
    key(field, 'Enter', { isComposing: true });
    expect(done).not.toHaveBeenCalled();
    field.dispatchEvent(new CompositionEvent('compositionend'));
    expect(field.hasAttribute('data-composing')).toBe(false);
  });
});
