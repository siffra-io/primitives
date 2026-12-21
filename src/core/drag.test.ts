import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createDrag, type DragPoint } from './drag.ts';

let el: HTMLElement;
let box: HTMLElement;
beforeEach(() => {
  document.body.innerHTML = `
    <div id="box" style="width:304px;height:200px;overflow:auto">
      <div style="width:1200px;height:1200px"><div id="it" style="width:96px;height:96px">it</div></div>
    </div>`;
  el = document.getElementById('it') as HTMLElement;
  box = document.getElementById('box') as HTMLElement;
});
afterEach(() => {
  document.body.innerHTML = '';
});

const fire = (type: string, x: number, y: number, init: PointerEventInit = {}): void => {
  el.dispatchEvent(
    new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, ...init }),
  );
};
const frames = (n: number): Promise<void> =>
  new Promise((done) => {
    const step = (left: number): void => {
      if (left === 0) done();
      else
        requestAnimationFrame(() => {
          step(left - 1);
        });
    };
    step(n);
  });

describe('threshold', () => {
  test('a press that never travels past it is a click, never a drag', () => {
    const calls: string[] = [];
    const drag = createDrag({
      onClick: () => calls.push('click'),
      onStart: () => calls.push('start'),
      onEnd: () => calls.push('end'),
    });
    drag.attach(el);
    fire('pointerdown', 10, 10);
    fire('pointermove', 12, 11);
    expect(drag.held).toBe(true);
    expect(drag.dragging).toBe(false);
    fire('pointerup', 12, 11);
    expect(calls).toEqual(['click']);
    expect(drag.held).toBe(false);
  });

  test('past it the drag starts where it crossed, then hears every move and ends on let go', () => {
    const seen: string[] = [];
    const record =
      (name: string) =>
      (p: DragPoint): void => {
        seen.push(`${name} ${p.dx},${p.dy}`);
      };
    const drag = createDrag({ onStart: record('start'), onMove: record('move'), onEnd: record('end') });
    drag.attach(el);
    fire('pointerdown', 10, 10);
    fire('pointermove', 14, 10);
    expect(el.hasAttribute('data-dragging')).toBe(true);
    fire('pointermove', 30, 20);
    fire('pointerup', 30, 20);
    expect(seen).toEqual(['start 4,0', 'move 4,0', 'move 20,10', 'end 20,10']);
    expect(el.hasAttribute('data-dragging')).toBe(false);
  });

  test('the threshold is an option', () => {
    const start = vi.fn();
    const drag = createDrag({ threshold: 8, onStart: start });
    drag.attach(el);
    fire('pointerdown', 0, 0);
    fire('pointermove', 5, 5);
    expect(start).not.toHaveBeenCalled();
    fire('pointermove', 8, 0);
    expect(start).toHaveBeenCalledOnce();
  });
});

describe('putting it back', () => {
  test('Escape cancels a drag and nothing else hears the key', () => {
    const cancel = vi.fn();
    const end = vi.fn();
    const heard = vi.fn();
    window.addEventListener('keydown', heard);
    const drag = createDrag({ onCancel: cancel, onEnd: end });
    drag.attach(el);
    fire('pointerdown', 0, 0);
    fire('pointermove', 20, 0);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fire('pointerup', 20, 0);
    window.removeEventListener('keydown', heard);
    expect(cancel).toHaveBeenCalledOnce();
    expect(end).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
    expect(el.hasAttribute('data-dragging')).toBe(false);
  });

  test('a lost pointer cancels; before the threshold it ends quietly', () => {
    const cancel = vi.fn();
    const click = vi.fn();
    const drag = createDrag({ onCancel: cancel, onClick: click });
    drag.attach(el);
    fire('pointerdown', 0, 0);
    fire('pointercancel', 0, 0);
    expect(drag.held).toBe(false);
    expect(cancel).not.toHaveBeenCalled();
    expect(click).not.toHaveBeenCalled();
    fire('pointerdown', 0, 0);
    fire('pointermove', 9, 0);
    fire('pointercancel', 9, 0);
    expect(cancel).toHaveBeenCalledOnce();
  });

  test('cancel() ends it from outside', () => {
    const cancel = vi.fn();
    const drag = createDrag({ onCancel: cancel });
    drag.attach(el);
    fire('pointerdown', 0, 0);
    fire('pointermove', 9, 0);
    drag.cancel();
    expect(cancel).toHaveBeenCalledOnce();
    expect(drag.held).toBe(false);
  });
});

describe('options', () => {
  test('axis keeps the other way at 0', () => {
    const move = vi.fn<(p: DragPoint) => void>();
    const drag = createDrag({ axis: 'x', onMove: move });
    drag.attach(el);
    fire('pointerdown', 0, 0);
    fire('pointermove', 2, 40);
    expect(move).not.toHaveBeenCalled();
    fire('pointermove', 10, 40);
    expect(move.mock.calls.at(-1)?.[0]).toMatchObject({ dx: 10, dy: 0 });
  });

  test('canStart may refuse a press; only the main button begins from attach', () => {
    const drag = createDrag({ canStart: (e) => !e.shiftKey });
    drag.attach(el);
    fire('pointerdown', 0, 0, { shiftKey: true });
    expect(drag.held).toBe(false);
    fire('pointerdown', 0, 0, { button: 2 });
    expect(drag.held).toBe(false);
    fire('pointerdown', 0, 0);
    expect(drag.held).toBe(true);
  });

  test('begin starts from a press heard elsewhere, held by the element given', () => {
    const start = vi.fn<(p: DragPoint) => void>();
    const drag = createDrag({ onStart: start });
    const event = new PointerEvent('pointerdown', { pointerId: 1, clientX: 0, clientY: 0 });
    drag.begin(event, el);
    fire('pointermove', 0, 12);
    expect(start.mock.calls[0]?.[0].holder).toBe(el);
  });

  test('the modifiers held come as words', () => {
    const move = vi.fn<(p: DragPoint) => void>();
    const drag = createDrag({ onMove: move });
    drag.attach(el);
    fire('pointerdown', 0, 0);
    fire('pointermove', 9, 0, { shiftKey: true });
    expect(move.mock.calls[0]?.[0].modifiers.extend).toBe(true);
  });
});

describe('auto-scroll', () => {
  test('near the container’s edge it scrolls, faster nearer, and onMove hears each scroll', async () => {
    const move = vi.fn<(p: DragPoint) => void>();
    const drag = createDrag({ onMove: move, scroll: () => box });
    drag.attach(el);
    const edge = box.getBoundingClientRect();
    fire('pointerdown', edge.left + 40, edge.top + 40);
    fire('pointermove', edge.left + 40, edge.bottom - 2);
    await frames(4);
    expect(box.scrollTop).toBeGreaterThan(0);
    const last = move.mock.calls.at(-1)?.[0];
    expect(last?.scrolled.y).toBe(box.scrollTop);
    // Away from the edge it stops.
    fire('pointermove', edge.left + 40, edge.top + 96);
    const at = box.scrollTop;
    await frames(3);
    expect(box.scrollTop).toBe(at);
    fire('pointerup', edge.left + 40, edge.top + 96);
  });

  test('scrollBy pans a view that scrolls itself, until it answers it can go no further', async () => {
    let panned = 0;
    const drag = createDrag({
      scroll: () => box,
      scrollBy: (_dx, dy) => {
        if (panned >= 40) return false;
        panned += dy;
        return true;
      },
    });
    drag.attach(el);
    const edge = box.getBoundingClientRect();
    fire('pointerdown', edge.left + 40, edge.top + 40);
    fire('pointermove', edge.left + 40, edge.bottom - 2);
    await frames(8);
    expect(panned).toBeGreaterThanOrEqual(40);
    expect(box.scrollTop).toBe(0);
    fire('pointerup', edge.left + 40, edge.bottom - 2);
  });
});
