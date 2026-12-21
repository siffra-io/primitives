import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { canvasPress, type CanvasPressEvent } from './canvas-press.ts';

let surface: HTMLElement;
let outer: HTMLElement;
let inner: HTMLElement;
let field: HTMLInputElement;
let stop: () => void;

beforeEach(() => {
  document.body.innerHTML = `
    <input id="away" />
    <div id="surface" style="width:400px;height:304px">
      <div id="outer" style="width:304px;height:200px">
        <div id="inner" tabindex="-1" style="width:96px;height:96px">inner</div>
        <input id="field" />
      </div>
    </div>`;
  surface = document.getElementById('surface') as HTMLElement;
  outer = document.getElementById('outer') as HTMLElement;
  inner = document.getElementById('inner') as HTMLElement;
  field = document.getElementById('field') as HTMLInputElement;
});
afterEach(() => {
  stop();
  document.body.innerHTML = '';
});

const down = (el: Element, init: PointerEventInit = {}): PointerEvent => {
  const event = new PointerEvent('pointerdown', {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'mouse',
    button: 0,
    clientX: 10,
    clientY: 20,
    ...init,
  });
  el.dispatchEvent(event);
  return event;
};

describe('order', () => {
  test('commit runs before the target hears the press', () => {
    const calls: string[] = [];
    const press = canvasPress({ commit: () => calls.push('commit') });
    stop = press.attach(surface);
    press.target(inner, { press: () => void calls.push('press') });
    down(inner);
    expect(calls).toEqual(['commit', 'press']);
  });

  test('intercept claims the press: no commit, no target', () => {
    const calls: string[] = [];
    const press = canvasPress({ intercept: () => true, commit: () => calls.push('commit') });
    stop = press.attach(surface);
    press.target(inner, { press: () => void calls.push('press') });
    down(inner);
    expect(calls).toEqual([]);
  });

  test('a target with keepsWork skips commit', () => {
    const commit = vi.fn();
    const press = canvasPress({ commit });
    stop = press.attach(surface);
    press.target(inner, { keepsWork: true, press: () => undefined });
    down(inner);
    expect(commit).not.toHaveBeenCalled();
  });

  test('the innermost target hears it; answering false passes it out', () => {
    const calls: string[] = [];
    const press = canvasPress();
    stop = press.attach(surface);
    press.target(outer, { press: (p) => void calls.push(`outer ${p.target.id}`) });
    const off = press.target(inner, {
      press: () => {
        calls.push('inner');
        return false;
      },
    });
    down(inner);
    off();
    down(inner);
    expect(calls).toEqual(['inner', 'outer outer', 'outer outer']);
  });

  test('targets can be added before or after the surface is attached', () => {
    const heard = vi.fn();
    const press = canvasPress();
    press.target(inner, { press: heard });
    stop = press.attach(surface);
    down(inner);
    expect(heard).toHaveBeenCalledOnce();
  });

  test('outside any target nothing happens and nothing commits', () => {
    const commit = vi.fn();
    const press = canvasPress({ commit });
    stop = press.attach(surface);
    down(surface);
    expect(commit).not.toHaveBeenCalled();
  });
});

describe('what owns its presses', () => {
  test('a text field inside a target is left alone: no commit, no target, it takes focus', async () => {
    const commit = vi.fn();
    const heard = vi.fn();
    const press = canvasPress({ commit });
    stop = press.attach(surface);
    press.target(outer, { press: heard });
    await userEvent.click(field);
    expect(commit).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field);
  });

  test('a text field keeps its own menu press, unless ownsMenu says otherwise', () => {
    const menu = vi.fn();
    let press = canvasPress({ platform: 'other' });
    stop = press.attach(surface);
    press.target(outer, { menu });
    const native = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    down(field, { button: 2 });
    field.dispatchEvent(native);
    expect(menu).not.toHaveBeenCalled();
    expect(native.defaultPrevented).toBe(false);
    stop();
    press = canvasPress({ platform: 'other', ownsMenu: '[data-owns-menu]' });
    stop = press.attach(surface);
    press.target(outer, { menu });
    down(field, { button: 2 });
    expect(menu).toHaveBeenCalledOnce();
    // Its left press is still its own.
    down(field);
    expect(menu).toHaveBeenCalledOnce();
  });

  test('ownsPress replaces what owns its presses', () => {
    const heard = vi.fn();
    const press = canvasPress({ ownsPress: '#inner' });
    stop = press.attach(surface);
    press.target(outer, { press: heard });
    down(inner);
    expect(heard).not.toHaveBeenCalled();
    down(field);
    expect(heard).toHaveBeenCalledOnce();
  });
});

describe('focus', () => {
  test('a press keeps keyboard focus where it was', async () => {
    const away = document.getElementById('away') as HTMLInputElement;
    away.focus();
    const press = canvasPress();
    stop = press.attach(surface);
    press.target(inner, { press: () => undefined });
    await userEvent.click(inner);
    expect(document.activeElement).toBe(away);
  });

  test("a target with focus: 'take' lets the press move it", async () => {
    (document.getElementById('away') as HTMLInputElement).focus();
    const press = canvasPress();
    stop = press.attach(surface);
    press.target(inner, { focus: 'take', press: () => undefined });
    await userEvent.click(inner);
    expect(document.activeElement).toBe(inner);
  });
});

describe('kinds', () => {
  test('a double press', async () => {
    const kinds: string[] = [];
    const press = canvasPress();
    stop = press.attach(surface);
    press.target(inner, {
      press: (p) => void kinds.push(p.kind),
      double: (p) => void kinds.push(p.kind),
    });
    await userEvent.dblClick(inner);
    expect(kinds).toEqual(['press', 'press', 'double']);
  });

  test('the second button is a menu press, heard on the press, and the browser menu never shows', () => {
    const menu = vi.fn<(p: CanvasPressEvent) => void>();
    const plain = vi.fn();
    const press = canvasPress({ platform: 'other' });
    stop = press.attach(surface);
    press.target(inner, { press: plain, menu });
    down(inner, { button: 2 });
    expect(menu).toHaveBeenCalledOnce();
    expect(plain).not.toHaveBeenCalled();
    const native = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    inner.dispatchEvent(native);
    expect(native.defaultPrevented).toBe(true);
    // The contextmenu after a pointer's menu press is not a second menu.
    expect(menu).toHaveBeenCalledOnce();
  });

  test('Control with the main button is a menu press on a Mac, an add press elsewhere', () => {
    const seen: string[] = [];
    const record = (p: CanvasPressEvent): void => {
      seen.push(`${p.kind} add=${String(p.modifiers.add)}`);
    };
    for (const on of ['mac', 'other'] as const) {
      const press = canvasPress({ platform: on });
      stop = press.attach(surface);
      press.target(inner, { press: record, menu: record });
      down(inner, { ctrlKey: true });
      stop();
    }
    stop = () => undefined;
    expect(seen).toEqual(['menu add=false', 'press add=true']);
  });

  test('⌘ adds on a Mac', () => {
    const press = vi.fn<(p: CanvasPressEvent) => void>();
    const canvas = canvasPress({ platform: 'mac' });
    stop = canvas.attach(surface);
    canvas.target(inner, { press });
    down(inner, { metaKey: true, shiftKey: true });
    expect(press.mock.calls[0]?.[0].modifiers).toEqual({ extend: true, add: true, alt: false });
  });

  test('the menu key asks the focused target, under its bottom left', () => {
    const menu = vi.fn<(p: CanvasPressEvent) => void>();
    const press = canvasPress();
    stop = press.attach(surface);
    press.target(inner, { menu });
    inner.focus();
    inner.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    const box = inner.getBoundingClientRect();
    expect(menu.mock.calls[0]?.[0]).toMatchObject({ kind: 'menu', x: box.left, y: box.bottom });
  });

  test('intercept is asked for every kind', () => {
    const kinds: string[] = [];
    const press = canvasPress({
      intercept: (p) => {
        kinds.push(p.kind);
        return true;
      },
    });
    stop = press.attach(surface);
    press.target(inner, {});
    down(inner);
    down(inner, { button: 2 });
    inner.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(kinds).toEqual(['press', 'menu', 'double']);
  });

  test('where it was and what pressed it', () => {
    const heard = vi.fn<(p: CanvasPressEvent) => void>();
    const press = canvasPress();
    stop = press.attach(surface);
    press.target(inner, { press: heard });
    down(inner, { pointerType: 'pen', clientX: 33, clientY: 44 });
    expect(heard.mock.calls[0]?.[0]).toMatchObject({ x: 33, y: 44, source: 'pen', target: inner });
  });
});

test('detaching stops every press', () => {
  const heard = vi.fn();
  const press = canvasPress();
  stop = press.attach(surface);
  press.target(inner, { press: heard });
  stop();
  down(inner);
  expect(heard).not.toHaveBeenCalled();
});
