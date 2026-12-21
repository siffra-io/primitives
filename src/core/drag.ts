/**
 * Drag: a press that travels, behaviour only.
 *
 * A press is held by the element it began on (pointer capture), so the drag follows the pointer anywhere on the
 * screen. Until the pointer has travelled `threshold` px it is still a press: let go there and `onClick` hears
 * it, never `onStart`. Past it the drag starts and `onMove` hears every move, with how far it has come. Letting
 * go ends it (`onEnd`); Escape, a lost pointer or `cancel()` ends it with `onCancel` instead, so the app can put
 * back what moved. While it drags the holder carries `data-dragging`.
 *
 * With `scroll`, a pointer held near that container's edges scrolls it, faster the closer it is, and `onMove`
 * hears again each frame it scrolls (what is under a still pointer has changed). Where things land, snapping and
 * what moves are the app's: Drag only says where the pointer is and how far it has come.
 */
import { modifiersOf, type Modifiers } from './platform.ts';

export interface DragPoint {
  /** The pointer now, in window px. */
  readonly x: number;
  readonly y: number;
  /** How far it has come since the press, in window px (along `axis` only, when one is set). */
  readonly dx: number;
  readonly dy: number;
  /** Where the press was. */
  readonly from: { readonly x: number; readonly y: number };
  /** How far the scrolled container has scrolled since the press. */
  readonly scrolled: { readonly x: number; readonly y: number };
  readonly modifiers: Modifiers;
  /** The element holding the drag. */
  readonly holder: HTMLElement;
  /** The browser's event behind this point (a frame of auto-scroll repeats the last pointer event). */
  readonly event: PointerEvent;
}

export interface DragOptions {
  /** Window px the pointer must travel before the press becomes a drag. Default 3. */
  readonly threshold?: number;
  /** Only this way: the other way's distance stays 0. */
  readonly axis?: 'x' | 'y';
  /** Asked on the press: false leaves it alone (another button, a part that isn't for dragging). */
  readonly canStart?: (event: PointerEvent) => boolean;
  /** The press let go before it travelled. */
  readonly onClick?: (point: DragPoint) => void;
  /** The press travelled past the threshold: the drag begins, at the point it crossed. */
  readonly onStart?: (point: DragPoint) => void;
  readonly onMove?: (point: DragPoint) => void;
  /** Let go after it started. */
  readonly onEnd?: (point: DragPoint) => void;
  /** Escape, a lost pointer or `cancel()`, after it started: put back what moved. */
  readonly onCancel?: (point: DragPoint) => void;
  /** A container that scrolls while the pointer is near its edges. */
  readonly scroll?: () => HTMLElement | null | undefined;
  /** Window px from a container's edge where scrolling begins. Default 32. */
  readonly scrollEdge?: number;
  /**
   * Scrolls by this much instead of the container's own scroll: a view that pans itself (a canvas, a map).
   * Answers whether it moved. `scroll` still gives the edges.
   */
  readonly scrollBy?: (dx: number, dy: number) => boolean;
}

export interface Drag {
  /** Begins from a press the app heard itself (Canvas press, say). `holder` holds it; default the event's target. */
  begin(event: PointerEvent, holder?: HTMLElement): void;
  /** Listens for presses on an element and begins from each. Answers how to stop. */
  attach(el: HTMLElement): () => void;
  /** Ends the drag as Escape would. */
  cancel(): void;
  /** Whether a press is held now, started or not. */
  readonly held: boolean;
  /** Whether it has started (travelled past the threshold). */
  readonly dragging: boolean;
  update(options: DragOptions): void;
}

/** The most a container scrolls in one frame, in px, with the pointer at its very edge. */
const SCROLL_MOST = 16;

interface Held {
  readonly id: number;
  readonly holder: HTMLElement;
  readonly from: { x: number; y: number };
  readonly scrollFrom: { x: number; y: number };
  started: boolean;
  last: PointerEvent;
  frame: number;
}

export function createDrag(initial: DragOptions = {}): Drag {
  let o: DragOptions = { ...initial };
  let held: Held | null = null;

  const container = (): HTMLElement | null => o.scroll?.() ?? null;
  const scrollNow = (): { x: number; y: number } => {
    const c = container();
    return { x: c?.scrollLeft ?? 0, y: c?.scrollTop ?? 0 };
  };
  const point = (h: Held, event: PointerEvent): DragPoint => {
    const now = scrollNow();
    const dx = o.axis === 'y' ? 0 : event.clientX - h.from.x;
    const dy = o.axis === 'x' ? 0 : event.clientY - h.from.y;
    return {
      x: event.clientX,
      y: event.clientY,
      dx,
      dy,
      from: h.from,
      scrolled: { x: now.x - h.scrollFrom.x, y: now.y - h.scrollFrom.y },
      modifiers: modifiersOf(event),
      holder: h.holder,
      event,
    };
  };

  /** One frame of auto-scroll: how far to scroll for a pointer this close to an edge. */
  const speed = (at: number, low: number, high: number, edge: number): number => {
    if (at < low + edge) return -Math.ceil(SCROLL_MOST * Math.min(1, (low + edge - at) / edge));
    if (at > high - edge) return Math.ceil(SCROLL_MOST * Math.min(1, (at - (high - edge)) / edge));
    return 0;
  };
  const autoScroll = (): void => {
    const h = held;
    if (!h) return;
    h.frame = 0;
    const c = container();
    if (!c || !h.started) return;
    const box = c.getBoundingClientRect();
    const edge = o.scrollEdge ?? 32;
    const byX = o.axis === 'y' ? 0 : speed(h.last.clientX, box.left, box.right, edge);
    const byY = o.axis === 'x' ? 0 : speed(h.last.clientY, box.top, box.bottom, edge);
    if (!byX && !byY) return;
    let moved: boolean;
    if (o.scrollBy) moved = o.scrollBy(byX, byY);
    else {
      const before = scrollNow();
      c.scrollBy(byX, byY);
      const after = scrollNow();
      moved = after.x !== before.x || after.y !== before.y;
    }
    if (moved) o.onMove?.(point(h, h.last));
    // It keeps going while the pointer stays near the edge and there is somewhere to go.
    if (moved) h.frame = requestAnimationFrame(autoScroll);
  };

  const finish = (): void => {
    const h = held;
    if (!h) return;
    held = null;
    if (h.frame) cancelAnimationFrame(h.frame);
    h.holder.removeAttribute('data-dragging');
    if (h.holder.hasPointerCapture(h.id)) h.holder.releasePointerCapture(h.id);
    h.holder.removeEventListener('pointermove', move);
    h.holder.removeEventListener('pointerup', up);
    h.holder.removeEventListener('pointercancel', lost);
    h.holder.removeEventListener('lostpointercapture', lost);
    window.removeEventListener('keydown', escape, true);
  };

  const move = (event: PointerEvent): void => {
    const h = held;
    if (!h || event.pointerId !== h.id) return;
    h.last = event;
    if (!h.started) {
      const p = point(h, event);
      if (Math.hypot(p.dx, p.dy) < (o.threshold ?? 3)) return;
      h.started = true;
      h.holder.setAttribute('data-dragging', '');
      o.onStart?.(p);
    }
    o.onMove?.(point(h, event));
    if (!h.frame && container()) h.frame = requestAnimationFrame(autoScroll);
  };
  const up = (event: PointerEvent): void => {
    const h = held;
    if (!h || event.pointerId !== h.id) return;
    const p = point(h, event);
    const started = h.started;
    finish();
    if (started) o.onEnd?.(p);
    else o.onClick?.(p);
  };
  const stop = (): void => {
    const h = held;
    if (!h) return;
    const p = point(h, h.last);
    const started = h.started;
    finish();
    if (started) o.onCancel?.(p);
  };
  const lost = (event: PointerEvent): void => {
    if (held && event.pointerId === held.id) stop();
  };
  const escape = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !held) return;
    // Escape is the drag's while it is held: nothing else hears it.
    event.preventDefault();
    event.stopPropagation();
    stop();
  };

  const begin = (event: PointerEvent, holder?: HTMLElement): void => {
    if (held || (o.canStart && !o.canStart(event))) return;
    const el = holder ?? (event.target instanceof HTMLElement ? event.target : null);
    if (!el) return;
    held = {
      id: event.pointerId,
      holder: el,
      from: { x: event.clientX, y: event.clientY },
      scrollFrom: scrollNow(),
      started: false,
      last: event,
      frame: 0,
    };
    // A pointer the browser no longer knows (a synthetic one) can't be captured; the drag still follows it here.
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // Not captured: moves outside the holder are not heard.
    }
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', lost);
    el.addEventListener('lostpointercapture', lost);
    window.addEventListener('keydown', escape, true);
  };

  return {
    begin,
    attach(el) {
      const down = (event: PointerEvent): void => {
        if (event.button !== 0) return;
        begin(event, el);
      };
      el.addEventListener('pointerdown', down);
      return () => {
        el.removeEventListener('pointerdown', down);
      };
    },
    cancel: stop,
    get held() {
      return held !== null;
    },
    get dragging() {
      return held?.started ?? false;
    },
    update(next) {
      o = { ...o, ...next };
    },
  };
}
