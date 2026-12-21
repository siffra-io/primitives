import { afterEach, describe, expect, test } from 'vitest';
import { followAnchor, place, placeElement } from './placement.ts';

const bounds = { left: 0, top: 0, width: 800, height: 600 };
const size = { width: 200, height: 160 };
const anchor = { left: 300, top: 200, width: 120, height: 32 };

describe('place', () => {
  test('under the anchor, starts aligned, offset by the gap; grows from the top left', () => {
    expect(place(anchor, size, { bounds, offset: 8 })).toEqual({
      x: 300,
      y: 240,
      side: 'bottom',
      align: 'start',
      origin: 'left top',
    });
  });

  test('every side and alignment', () => {
    expect(place(anchor, size, { bounds, side: 'top', align: 'end' })).toMatchObject({ x: 220, y: 40 });
    expect(place(anchor, size, { bounds, side: 'right', align: 'center' })).toMatchObject({ x: 420, y: 136 });
    expect(place(anchor, size, { bounds, side: 'left' })).toMatchObject({ x: 100, y: 200, origin: 'right top' });
  });

  test('no room below and more above: it flips to the top', () => {
    const low = { ...anchor, top: 500 };
    expect(place(low, size, { bounds })).toMatchObject({ side: 'top', y: 340, origin: 'left bottom' });
    expect(place(low, size, { bounds, flip: false })).toMatchObject({ side: 'bottom', y: 432 });
  });

  test('a point near the right edge grows to the left; near the corner it grows up and left', () => {
    expect(place({ x: 700, y: 100 }, size, { bounds })).toMatchObject({ x: 500, align: 'end', origin: 'right top' });
    expect(place({ x: 700, y: 550 }, size, { bounds })).toMatchObject({
      x: 500,
      y: 390,
      side: 'top',
      align: 'end',
      origin: 'right bottom',
    });
  });

  test('what neither side holds is shifted back inside, margin from the edge', () => {
    const wide = { width: 780, height: 40 };
    // Its right edge 8 px in from the window's; with no margin, on it.
    expect(place({ x: 400, y: 100 }, wide, { bounds })).toMatchObject({ x: 12 });
    expect(place({ x: 400, y: 100 }, wide, { bounds, margin: 0 })).toMatchObject({ x: 20 });
    // Wider than the room: its start stays in sight.
    expect(place({ x: 400, y: 100 }, { width: 900, height: 40 }, { bounds })).toMatchObject({ x: 8 });
    expect(place({ x: 400, y: 100 }, wide, { bounds, shift: false })).toMatchObject({ x: 400 });
    // Without flipAlign it keeps its start and is only shifted.
    expect(place({ x: 700, y: 100 }, size, { bounds, flipAlign: false })).toMatchObject({ x: 592, align: 'start' });
  });

  test('a DOMRect is a box, not a point', () => {
    expect(place(new DOMRect(300, 200, 120, 32), size, { bounds, offset: 8 })).toMatchObject({ x: 300, y: 240 });
  });

  test('a negative offset overlaps, and crossOffset moves it along the side', () => {
    expect(place(anchor, size, { bounds, side: 'right', offset: -4, crossOffset: -8 })).toMatchObject({
      x: 416,
      y: 192,
    });
  });
});

describe('on elements', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  test('placeElement moves a fixed element there and marks the side it ended on', () => {
    document.body.innerHTML = `
      <button id="a" style="position:fixed;left:40px;top:40px;width:96px;height:32px">a</button>
      <div id="f" style="position:fixed;left:0;top:0;width:160px;height:96px"></div>`;
    const el = document.getElementById('f') as HTMLElement;
    const at = placeElement(el, document.getElementById('a') as HTMLElement, { offset: 8 });
    expect(at).toMatchObject({ x: 40, y: 80, side: 'bottom' });
    expect(el.getBoundingClientRect()).toMatchObject({ left: 40, top: 80 });
    expect(el.dataset.side).toBe('bottom');
    expect(el.dataset.align).toBe('start');
  });

  test('followAnchor places it again after the window changes, until stopped', async () => {
    document.body.innerHTML = `
      <button id="a" style="position:fixed;left:40px;top:40px;width:96px;height:32px">a</button>
      <div id="f" style="position:fixed;left:0;top:0;width:160px;height:96px"></div>`;
    const [a, el] = [document.getElementById('a') as HTMLElement, document.getElementById('f') as HTMLElement];
    const stop = followAnchor(el, a);
    a.style.left = '120px';
    dispatchEvent(new Event('resize'));
    await new Promise((done) => requestAnimationFrame(done));
    expect(el.getBoundingClientRect().left).toBe(120);
    stop();
    a.style.left = '200px';
    dispatchEvent(new Event('resize'));
    await new Promise((done) => requestAnimationFrame(done));
    expect(el.getBoundingClientRect().left).toBe(120);
  });
});
