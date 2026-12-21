import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { layerHasFocus, openLayer, type OpenLayer } from './layer.ts';

const $ = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
let opened: OpenLayer[] = [];
const open = (...args: Parameters<typeof openLayer>): OpenLayer => {
  const layer = openLayer(...args);
  opened.push(layer);
  return layer;
};

beforeEach(() => {
  document.body.innerHTML = `
    <button id="opener">Open</button>
    <div id="page">Page</div>
    <div id="parent"><button id="p1">One</button><input id="p2" /><button id="p3">Three</button></div>
    <div id="child"><button id="c1">Child</button></div>`;
});
afterEach(() => {
  for (const layer of opened) layer.close(false);
  opened = [];
  document.body.innerHTML = '';
});

const pressOn = (el: HTMLElement): void => {
  el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 }));
};
const keyOn = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  el.dispatchEvent(event);
  return event;
};

describe('dismiss', () => {
  test('a press outside asks the layer to go; a press inside does not', () => {
    const dismiss = vi.fn();
    open({ inside: () => [$('parent')], onDismiss: dismiss });
    pressOn($('p1'));
    expect(dismiss).not.toHaveBeenCalled();
    pressOn($('page'));
    expect(dismiss).toHaveBeenCalledWith('outside', expect.any(PointerEvent));
  });

  test('the press is checked from the top down: a press in the parent closes only the child', () => {
    const parent = vi.fn();
    const child = vi.fn();
    open({ inside: () => [$('parent')], onDismiss: parent });
    open({ inside: () => [$('child')], onDismiss: child });
    pressOn($('p1'));
    expect(child).toHaveBeenCalledOnce();
    expect(parent).not.toHaveBeenCalled();
    pressOn($('page'));
    expect(parent).toHaveBeenCalledOnce();
  });

  test('Escape asks the top layer only, and not when something inside already took it', () => {
    const parent = vi.fn();
    const child = vi.fn();
    open({ inside: () => [$('parent')], onDismiss: parent });
    open({ inside: () => [$('child')], onDismiss: child });
    const event = keyOn($('c1'), 'Escape');
    expect(child).toHaveBeenCalledWith('escape', event);
    expect(event.defaultPrevented).toBe(true);
    expect(parent).not.toHaveBeenCalled();
    $('c1').addEventListener('keydown', (e) => {
      e.preventDefault();
    });
    keyOn($('c1'), 'Escape');
    expect(child).toHaveBeenCalledOnce();
  });

  test('once every layer has closed, presses and keys are left alone', () => {
    const dismiss = vi.fn();
    const layer = openLayer({ inside: () => [$('parent')], onDismiss: dismiss });
    layer.close(false);
    pressOn($('page'));
    keyOn(document.body, 'Escape');
    expect(dismiss).not.toHaveBeenCalled();
  });
});

describe('opener', () => {
  test('a press on the opener closes the layer and is swallowed, its click too, so it does not open it again', () => {
    const dismiss = vi.fn();
    const opener = $('opener');
    const down = vi.fn();
    const clicked = vi.fn();
    opener.addEventListener('pointerdown', down);
    opener.addEventListener('click', clicked);
    open({ inside: () => [$('parent')], opener: () => opener, onDismiss: dismiss });
    pressOn(opener);
    opener.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(dismiss).toHaveBeenCalledWith('outside', expect.any(PointerEvent));
    expect(down).not.toHaveBeenCalled();
    expect(clicked).not.toHaveBeenCalled();
    // The next press is the page's again.
    opened[0]?.close(false);
    pressOn(opener);
    opener.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(down).toHaveBeenCalledTimes(1);
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  test('a press elsewhere outside closes it and goes through', () => {
    const page = vi.fn();
    $('page').addEventListener('pointerdown', page);
    open({ inside: () => [$('parent')], opener: () => $('opener'), onDismiss: vi.fn() });
    pressOn($('page'));
    expect(page).toHaveBeenCalledTimes(1);
  });
});

describe('focus', () => {
  test('closing returns focus to what had it before, when focus was inside', () => {
    $('opener').focus();
    const layer = openLayer({ inside: () => [$('parent')] });
    $('p2').focus();
    expect(layerHasFocus()).toBe(true);
    layer.close();
    expect(document.activeElement).toBe($('opener'));
    expect(layerHasFocus()).toBe(false);
  });

  test('focus a press moved elsewhere stays there; restoreFocus false leaves it too', () => {
    $('opener').focus();
    const one = openLayer({ inside: () => [$('parent')] });
    $('c1').focus();
    one.close();
    expect(document.activeElement).toBe($('c1'));
    const two = openLayer({ inside: () => [$('parent')], origin: $('opener') });
    $('p1').focus();
    two.close(false);
    expect(document.activeElement).toBe($('p1'));
  });

  test('focus that fell to the page goes back: its element removed, or a press outside on nothing focusable', () => {
    $('opener').focus();
    const removed = openLayer({ inside: () => [$('parent')] });
    $('p2').focus();
    $('parent').remove();
    expect(document.activeElement).toBe(document.body);
    removed.close();
    expect(document.activeElement).toBe($('opener'));
    const blank = openLayer({ inside: () => [$('child')] });
    $('c1').focus();
    pressOn($('page'));
    $('c1').blur();
    blank.close();
    expect(document.activeElement).toBe($('opener'));
  });

  test('an origin passed on is where focus returns (one layer following another)', () => {
    $('opener').focus();
    const first = openLayer({ inside: () => [$('parent')] });
    $('p1').focus();
    const second = openLayer({ inside: () => [$('child')], origin: first.origin });
    first.close(false);
    $('c1').focus();
    second.close();
    expect(document.activeElement).toBe($('opener'));
  });

  test('trapFocus: Tab and Shift+Tab go round the layer', () => {
    open({ inside: () => [$('parent')], trapFocus: true });
    $('p3').focus();
    keyOn($('p3'), 'Tab');
    expect(document.activeElement).toBe($('p1'));
    keyOn($('p1'), 'Tab', { shiftKey: true });
    expect(document.activeElement).toBe($('p3'));
  });

  test('top says whether the layer is uppermost', () => {
    const a = open({ inside: () => [$('parent')] });
    const b = open({ inside: () => [$('child')] });
    expect(a.top).toBe(false);
    expect(b.top).toBe(true);
    b.close(false);
    expect(a.top).toBe(true);
  });
});
