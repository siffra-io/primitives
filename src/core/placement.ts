/**
 * Placement: where a floating thing (a menu, a popover, a tooltip, a submenu) sits next to what opened it, and
 * inside the window. Behaviour only: it works out a place and the side it ended on, and `placeElement` puts an
 * element there; the look and the motion stay yours.
 *
 * It tries the side asked for. Where there is no room there and more on the other side, it flips. Along the
 * side, where the alignment asked for would cross an edge and the opposite one fits, it flips that too (a
 * context menu near the right edge grows to the left). Whatever still crosses is shifted back inside, `margin`
 * from the edge. What opened it may be an element, a box or a point (the pointer's tip).
 */

export type Side = 'top' | 'bottom' | 'left' | 'right';
export type Align = 'start' | 'center' | 'end';

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface PlaceOptions {
  /** Which side of the anchor. Default `bottom`. */
  readonly side?: Side;
  /** Along that side: the floating thing's start on the anchor's start, centred, or end on end. Default `start`. */
  readonly align?: Align;
  /** Px between the anchor and the floating thing. Negative overlaps them (a submenu over its menu's edge). */
  readonly offset?: number;
  /** Px along the side, after aligning (a submenu's first row level with its row). */
  readonly crossOffset?: number;
  /** How far it stays inside the bounds. Default 8. */
  readonly margin?: number;
  /** Go to the other side when this one has no room. Default true. */
  readonly flip?: boolean;
  /** Take the other alignment when this one crosses an edge and that one fits. Default: as `flip`. */
  readonly flipAlign?: boolean;
  /** Push it back inside when it still crosses. Default true. */
  readonly shift?: boolean;
  /** What it stays inside. Default the window. */
  readonly bounds?: Box;
}

export interface Placement {
  /** Where its top-left corner goes, in the same px as the anchor (window px for an element). */
  readonly x: number;
  readonly y: number;
  /** The side and alignment it ended on, after any flip. */
  readonly side: Side;
  readonly align: Align;
  /** A CSS `transform-origin` at the corner or edge nearest the anchor, so it grows out of it. */
  readonly origin: string;
}

const OPPOSITE: Record<Side, Side> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
const vertical = (side: Side): boolean => side === 'top' || side === 'bottom';

const boxOf = (anchor: Element | Box | Point): Box => {
  if (anchor instanceof Element) {
    const r = anchor.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  // A box first: a DOMRect has x and y too.
  if ('width' in anchor) return { left: anchor.left, top: anchor.top, width: anchor.width, height: anchor.height };
  return { left: anchor.x, top: anchor.y, width: 0, height: 0 };
};
const windowBox = (): Box => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });

/** Works out where a floating thing of `size` goes next to `anchor`. */
export function place(
  anchor: Element | Box | Point,
  size: { readonly width: number; readonly height: number },
  options: PlaceOptions = {},
): Placement {
  const a = boxOf(anchor);
  const bounds = options.bounds ?? windowBox();
  const margin = options.margin ?? 8;
  const offset = options.offset ?? 0;
  const cross = options.crossOffset ?? 0;
  const [low, high] = [
    { x: bounds.left + margin, y: bounds.top + margin },
    { x: bounds.left + bounds.width - margin, y: bounds.top + bounds.height - margin },
  ];

  /** Where it goes on `side`, along the main axis. */
  const main = (side: Side): number => {
    if (side === 'bottom') return a.top + a.height + offset;
    if (side === 'top') return a.top - offset - size.height;
    if (side === 'right') return a.left + a.width + offset;
    return a.left - offset - size.width;
  };
  /** The room on `side` for its size, negative where it crosses. */
  const room = (side: Side): number => {
    const at = main(side);
    if (side === 'bottom') return high.y - (at + size.height);
    if (side === 'top') return at - low.y;
    if (side === 'right') return high.x - (at + size.width);
    return at - low.x;
  };
  let side = options.side ?? 'bottom';
  if ((options.flip ?? true) && room(side) < 0 && room(OPPOSITE[side]) > room(side)) side = OPPOSITE[side];

  const down = vertical(side);
  const [start, length, extent, min, max] = down
    ? [a.left, a.width, size.width, low.x, high.x]
    : [a.top, a.height, size.height, low.y, high.y];
  const along = (align: Align): number =>
    (align === 'start' ? start : align === 'end' ? start + length - extent : start + (length - extent) / 2) + cross;
  const fits = (at: number): boolean => at >= min && at + extent <= max;
  let align = options.align ?? 'start';
  if ((options.flipAlign ?? options.flip ?? true) && !fits(along(align)) && align !== 'center') {
    const other: Align = align === 'start' ? 'end' : 'start';
    if (fits(along(other))) align = other;
  }

  let [x, y] = down ? [along(align), main(side)] : [main(side), along(align)];
  if (options.shift ?? true) {
    x = Math.max(low.x, Math.min(x, high.x - size.width));
    y = Math.max(low.y, Math.min(y, high.y - size.height));
  }
  const towards = { start: down ? 'left' : 'top', center: 'center', end: down ? 'right' : 'bottom' }[align];
  const origin = down ? `${towards} ${OPPOSITE[side]}` : `${OPPOSITE[side]} ${towards}`;
  return { x, y, side, align, origin };
}

/**
 * Places a fixed-position element next to `anchor`, measured as it is now: its transform moves it there, and it
 * gets `data-side` and `data-align` for the styles. Answers where it went.
 */
export function placeElement(el: HTMLElement, anchor: Element | Box | Point, options: PlaceOptions = {}): Placement {
  el.style.transform = 'none';
  // Measured without a CSS `translate` (a tip's 4 px rise, maybe mid-way): that stays an offset on top of the
  // place. Read, not switched off, so no transition starts.
  const [tx = 0, ty = 0] = (getComputedStyle(el).translate.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
  const box = el.getBoundingClientRect();
  const own = { left: box.left - tx, top: box.top - ty, width: box.width, height: box.height };
  const at = place(anchor, { width: own.width, height: own.height }, options);
  // Fixed at the window's top left, or wherever it sits at rest: the transform moves it the rest of the way.
  el.style.transform = `translate(${String(Math.round(at.x - own.left))}px, ${String(Math.round(at.y - own.top))}px)`;
  el.dataset.side = at.side;
  el.dataset.align = at.align;
  return at;
}

/**
 * Keeps an element placed while the page scrolls or the window changes size. Answers how to stop. Call it when
 * it opens and stop when it closes.
 */
export function followAnchor(el: HTMLElement, anchor: Element, options: PlaceOptions = {}): () => void {
  let frame = 0;
  const again = (): void => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      placeElement(el, anchor, options);
    });
  };
  placeElement(el, anchor, options);
  addEventListener('scroll', again, true);
  addEventListener('resize', again);
  return () => {
    cancelAnimationFrame(frame);
    removeEventListener('scroll', again, true);
    removeEventListener('resize', again);
  };
}
