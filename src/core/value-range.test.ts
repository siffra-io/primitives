import { afterEach, describe, expect, test, vi } from 'vitest';
import { shareOf, snapValue, stepFrom, stepValue, valueRange } from './value-range.ts';

afterEach(() => {
  document.body.innerHTML = '';
});
const make = (): { track: HTMLElement; knob: HTMLElement } => {
  document.body.innerHTML = '<div id="track"><span id="knob"></span></div>';
  const track = document.getElementById('track') as HTMLElement;
  const knob = document.getElementById('knob') as HTMLElement;
  // A 200 px track at x 100.
  track.getBoundingClientRect = () => new DOMRect(100, 0, 200, 16);
  knob.getBoundingClientRect = () => new DOMRect(0, 0, 16, 16);
  track.setPointerCapture = () => undefined;
  track.hasPointerCapture = () => false;
  return { track, knob };
};
const pointer = (el: HTMLElement, type: string, clientX: number): void => {
  el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, button: 0, clientX }));
};
const key = (el: HTMLElement, k: string, shiftKey = false): void => {
  el.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey, bubbles: true, cancelable: true }));
};

describe('value range', () => {
  test('a number field steps from its value: precision kept, no ends unless given', () => {
    expect(stepFrom(8.5, 'ArrowUp', false)).toBe(9.5);
    expect(stepFrom(0.1, 'ArrowUp', false, { step: 0.2 })).toBe(0.3);
    expect(stepFrom(8, 'ArrowDown', true)).toBe(-2);
    expect(stepFrom(1.5, 'ArrowUp', false, { places: 2 })).toBe(2.5);
    expect(stepFrom(7, 'ArrowUp', true, { max: 10 })).toBe(10);
    expect(stepFrom(7, 'PageDown', false, { min: 0 })).toBe(0);
    expect(stepFrom(7, 'Home', false)).toBeNull();
    expect(stepFrom(7, 'End', false, { max: 99 })).toBe(99);
    expect(stepFrom(7, 'a', false)).toBeNull();
  });

  test('snaps to the step from min, inside the ends, without float dust', () => {
    expect(snapValue(0.30000000000000004, { min: 0, max: 1, step: 0.1 })).toBe(0.3);
    expect(snapValue(12, { min: 0, max: 10 })).toBe(10);
    expect(snapValue(7, { min: 1, max: 10, step: 3 })).toBe(7);
    expect(snapValue(9.9, { min: 1, max: 10, step: 3 })).toBe(10);
    expect(shareOf(25, { min: 0, max: 100 })).toBe(0.25);
  });

  test('keys: arrows a step, Shift ten, pages a tenth, Home and End the ends', () => {
    const b = { min: 0, max: 100 };
    expect(stepValue(50, 'ArrowRight', false, b)).toBe(51);
    expect(stepValue(50, 'ArrowDown', true, b)).toBe(40);
    expect(stepValue(50, 'PageUp', false, b)).toBe(60);
    expect(stepValue(50, 'Home', false, b)).toBe(0);
    expect(stepValue(98, 'ArrowUp', true, b)).toBe(100);
    expect(stepValue(50, 'a', false, b)).toBeNull();
  });

  test('a press on the track jumps there and follows; release keeps it once', () => {
    const { track, knob } = make();
    const input = vi.fn();
    const change = vi.fn();
    const r = valueRange(track, knob, { min: 0, max: 100, defaultValue: 10, onInput: input, onChange: change });
    expect(knob.getAttribute('role')).toBe('slider');
    expect(knob.getAttribute('aria-valuenow')).toBe('10');
    pointer(track, 'pointerdown', 200);
    expect(r.value()).toBe(50);
    expect(knob.hasAttribute('data-dragging')).toBe(true);
    pointer(track, 'pointermove', 260);
    expect(knob.getAttribute('aria-valuenow')).toBe('80');
    expect(change).not.toHaveBeenCalled();
    pointer(track, 'pointerup', 260);
    expect(change).toHaveBeenCalledTimes(1);
    expect(change).toHaveBeenCalledWith(80);
    expect(knob.hasAttribute('data-dragging')).toBe(false);
    expect(track.style.getPropertyValue('--range-share')).toBe('0.8');
    expect(input).toHaveBeenLastCalledWith(80, { source: 'pointer', over: 0 });
  });

  test('past an end the pointer pulls, never more than 4 px', () => {
    const { track, knob } = make();
    const input = vi.fn();
    valueRange(track, knob, { min: 0, max: 100, onInput: input });
    pointer(track, 'pointerdown', 1000);
    const [n, move] = input.mock.lastCall as [number, { over: number }];
    expect(n).toBe(100);
    expect(move.over).toBeGreaterThan(3.9);
    expect(move.over).toBeLessThanOrEqual(4);
  });

  test('Escape mid-drag puts it back', () => {
    const { track, knob } = make();
    const change = vi.fn();
    const cancel = vi.fn();
    const r = valueRange(track, knob, { min: 0, max: 100, defaultValue: 30, onChange: change, onCancel: cancel });
    pointer(track, 'pointerdown', 250);
    key(knob, 'Escape');
    expect(r.value()).toBe(30);
    expect(cancel).toHaveBeenCalledWith(30);
    pointer(track, 'pointerup', 250);
    expect(change).not.toHaveBeenCalled();
  });

  test('a value you keep shows a change until you pass a new one', () => {
    const { track, knob } = make();
    const change = vi.fn();
    const r = valueRange(track, knob, { min: 0, max: 100, value: 20, onChange: change });
    key(knob, 'ArrowRight', true);
    expect(change).toHaveBeenCalledWith(30);
    expect(r.value()).toBe(30);
    key(knob, 'ArrowRight');
    expect(change).toHaveBeenLastCalledWith(31);
    r.update({ min: 0, max: 100, value: 5, onChange: change });
    expect(knob.getAttribute('aria-valuenow')).toBe('5');
  });

  test('disabled: no presses, no keys, out of the tab order', () => {
    const { track, knob } = make();
    const change = vi.fn();
    valueRange(track, knob, { min: 0, max: 100, disabled: true, onChange: change });
    pointer(track, 'pointerdown', 200);
    key(knob, 'ArrowRight');
    expect(change).not.toHaveBeenCalled();
    expect(knob.tabIndex).toBe(-1);
    expect(knob.getAttribute('aria-disabled')).toBe('true');
  });
});
