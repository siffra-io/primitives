import { afterEach, describe, expect, test, vi } from 'vitest';
import { mixedOf, toggle } from './toggle.ts';

afterEach(() => {
  document.body.innerHTML = '';
});
const make = (html = '<button id="t">Wi-Fi</button>'): HTMLElement => {
  document.body.innerHTML = html;
  return document.getElementById('t') as HTMLElement;
};
const click = (el: HTMLElement): void => {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }));
  el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, pointerType: 'mouse', button: 0 }));
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
};

describe('toggle', () => {
  test('a checkbox keeps its own state: a press flips it, ARIA and data-state follow', () => {
    const el = make();
    const change = vi.fn();
    const t = toggle(el, { onChange: change });
    expect(el.getAttribute('role')).toBe('checkbox');
    expect(el.getAttribute('aria-checked')).toBe('false');
    expect(el.dataset.state).toBe('off');
    click(el);
    expect(t.checked()).toBe(true);
    expect(el.getAttribute('aria-checked')).toBe('true');
    expect(el.dataset.state).toBe('on');
    expect(change).toHaveBeenCalledWith(true, expect.objectContaining({ source: 'mouse' }));
  });

  test('held by you: a press only asks; mixed asks for on', () => {
    const el = make();
    const change = vi.fn();
    const t = toggle(el, { checked: 'mixed', onChange: change });
    expect(el.getAttribute('aria-checked')).toBe('mixed');
    expect(el.dataset.state).toBe('mixed');
    click(el);
    expect(change).toHaveBeenCalledWith(true, expect.anything());
    expect(t.checked()).toBe('mixed');
    t.update({ checked: true, onChange: change });
    expect(el.dataset.state).toBe('on');
  });

  test('a switch and a toggle button carry their own ARIA', () => {
    const sw = make();
    toggle(sw, { kind: 'switch', defaultChecked: true });
    expect(sw.getAttribute('role')).toBe('switch');
    expect(sw.getAttribute('aria-checked')).toBe('true');
    const button = make();
    toggle(button, { kind: 'button' });
    expect(button.getAttribute('role')).toBeNull();
    expect(button.getAttribute('aria-pressed')).toBe('false');
  });

  test('a disclosure names its panel and gives it the state; Space opens it from the keyboard', () => {
    const el = make('<button id="t">More</button><div id="p"></div>');
    const panel = document.getElementById('p') as HTMLElement;
    toggle(el, { kind: 'disclosure', controls: () => panel });
    expect(el.getAttribute('aria-expanded')).toBe('false');
    expect(el.getAttribute('aria-controls')).toBe('p');
    expect(panel.dataset.state).toBe('closed');
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }));
    expect(el.getAttribute('aria-expanded')).toBe('true');
    expect(panel.dataset.state).toBe('open');
  });

  test('a native checkbox gets checked and indeterminate', () => {
    const el = make('<input id="t" type="checkbox" />') as HTMLInputElement;
    toggle(el, { checked: 'mixed' });
    expect(el.indeterminate).toBe(true);
    expect(el.getAttribute('role')).toBeNull();
  });

  test('disabled does not flip', () => {
    const el = make();
    const t = toggle(el, { disabled: true });
    click(el);
    expect(t.checked()).toBe(false);
  });
});

test('mixedOf: on when all are, off when none, mixed between', () => {
  expect(mixedOf([true, true])).toBe(true);
  expect(mixedOf([false, false])).toBe(false);
  expect(mixedOf([true, false])).toBe('mixed');
});
