/**
 * Menu: a list of actions that opens over the page (a context menu, a dropdown's list, a submenu). Behaviour
 * only, made of the other primitives: a Layer (a press outside or Escape asks it to go, and focus goes back
 * where it was), List keys (↑ ↓ wrap, Home and End, typing a row's first letters), and Placement for where you
 * put it.
 *
 * Keyboard and pointer share one highlight: it starts where you say, follows the pointer row to row, and
 * leaves when the pointer is over no row. Enter, Space or a click picks the highlighted row. A row with a
 * submenu opens it after the pointer rests on it (120 ms) or with →; ← in a submenu, or Escape, closes only
 * the submenu (its own layer is on top). Tab closes the menu. With a search field inside, typing is the
 * field's, and ↑ ↓ Enter still move and pick.
 *
 * Focus stays on the menu (or its search field); the highlighted row is named in `aria-activedescendant` and
 * marked `data-highlighted`. Every key pressed in the menu stays in it: nothing reaches the page under it.
 */
import { openLayer, type OpenLayer } from './layer.ts';
import type { Point } from './placement.ts';
import { listKeys } from './list-keys.ts';

export type MenuCloseReason = 'escape' | 'outside' | 'tab' | 'left';

export interface MenuOptions {
  /** The rows, in order (separators left out). */
  readonly items: () => readonly HTMLElement[];
  /** A row picked: pressed, or Enter or Space on the highlight. Not called for a row with a submenu. */
  readonly onAction?: (index: number, how: 'pointer' | 'keyboard') => void;
  /** It asks to close: Escape, a press outside, Tab, or ← in a submenu. Close it (dispose) or not. */
  readonly onClose?: (reason: MenuCloseReason) => void;
  /** Open row `index`'s submenu: by the keyboard (focus it, highlight its first row) or by resting on it. */
  readonly onSubmenu?: (index: number, keyboard: boolean) => void;
  /** Close the open submenu: the pointer rested on another row. */
  readonly onSubmenuClose?: () => void;
  /**
   * The open submenu's element, or nothing. With it, the pointer can cut the corner from its row toward it
   * (the safe path): for up to `safePath` ms, while it stays in the triangle from where it left the row to the
   * submenu's near edge, the rows it crosses are not highlighted and the submenu stays open.
   */
  readonly submenuElement?: () => HTMLElement | null | undefined;
  /** How long the safe path holds, in ms. Default 400. */
  readonly safePath?: number;
  /** The safe path's triangle while the pointer is on it, and null once it is not (to draw it). */
  readonly onSafePath?: (triangle: readonly [Point, Point, Point] | null) => void;
  /** Which rows have a submenu. Default: those with `aria-haspopup`. */
  readonly hasSubmenu?: (item: HTMLElement, index: number) => boolean;
  /** Rows passed over and not picked. Default: `aria-disabled="true"`. */
  readonly disabled?: (item: HTMLElement, index: number) => boolean;
  /** The highlight when it opens: -1 for none (opened by a pointer), 0 for the first row (by the keyboard). */
  readonly start?: number;
  /** A submenu: ← asks it to close. */
  readonly submenu?: boolean;
  /** Typing a row's first letters moves to it. Default true; false when a search field types instead. */
  readonly typeahead?: boolean;
  /** How long the pointer rests on a row before its submenu opens, or another's closes, in ms. Default 120. */
  readonly rest?: number;
  /** Elements that are the menu too, for a press (a search line drawn outside it). */
  readonly inside?: () => readonly (Element | null | undefined)[];
  /** Where focus returns. Default what had focus when it opened. */
  readonly origin?: Element | null;
  /** What opened it: a press there only closes it (see the layer's `opener`). */
  readonly opener?: () => Element | null | undefined;
  /** Each time the highlight changes. */
  readonly onHighlight?: (index: number) => void;
}

export interface Menu {
  /** The highlighted row, -1 for none. */
  active(): number;
  /** The letters typed so far to find a row (cleared a second after the last). */
  typed(): string;
  /** Moves the highlight (an opened submenu's row stays lit). */
  highlight(index: number): void;
  update(options: MenuOptions): void;
  /** Takes it off: the layer closes, and focus goes back (unless `restoreFocus` is false). */
  dispose(restoreFocus?: boolean): void;
}

const REST = 120;
const SAFE_PATH = 400;

/** Whether `p` is inside the triangle a, b, c (edges included). */
const inTriangle = (p: Point, a: Point, b: Point, c: Point): boolean => {
  const side = (u: Point, v: Point): number => (v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x);
  const [d1, d2, d3] = [side(a, b), side(b, c), side(c, a)];
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
};
let ids = 0;

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

export function menu(el: HTMLElement, initial: MenuOptions): Menu {
  let o = initial;
  let active = -1;
  let resting = 0;
  let restingOn = -1;
  /** The row the pointer is over, -1 for none. */
  let pointerRow = -1;
  /** The row whose submenu was opened last, and where and when the pointer was last on it (the safe path). */
  let subRow = -1;
  let apex: (Point & { at: number }) | null = null;
  let safeTimer = 0;
  /** The submenu's element, when the one open is this menu's. */
  const openSub = (): HTMLElement | null => {
    const sub = o.submenuElement?.();
    return sub?.isConnected && subRow >= 0 ? sub : null;
  };
  /** Whether the pointer, at `p`, is on its way from the submenu's row to the submenu. */
  let onPath = false;
  const tellPath = (triangle: readonly [Point, Point, Point] | null): void => {
    if (!triangle && !onPath) return;
    onPath = triangle !== null;
    o.onSafePath?.(triangle);
  };
  const onSafePath = (p: Point): boolean => {
    const sub = openSub();
    if (!sub || !apex || performance.now() - apex.at > (o.safePath ?? SAFE_PATH)) {
      tellPath(null);
      return false;
    }
    const box = sub.getBoundingClientRect();
    const x = box.left >= apex.x ? box.left : box.right;
    const triangle = [
      { x: apex.x, y: apex.y },
      { x, y: box.top },
      { x, y: box.bottom },
    ] as const;
    const inside = inTriangle(p, ...triangle);
    tellPath(inside ? triangle : null);
    return inside;
  };
  const keys = listKeys({ count: 0 });
  const isOff = (item: HTMLElement, i: number): boolean =>
    (o.disabled ?? ((it) => it.getAttribute('aria-disabled') === 'true'))(item, i);
  const opens = (item: HTMLElement, i: number): boolean =>
    (o.hasSubmenu ?? ((it) => it.hasAttribute('aria-haspopup')))(item, i);

  const paint = (): void => {
    const items = o.items();
    items.forEach((item, i) => {
      item.id ||= `menu-row-${String(++ids)}`;
      item.toggleAttribute('data-highlighted', i === active);
    });
    const id = items[active]?.id;
    for (const holder of [el, ...(el.querySelectorAll('input') as Iterable<HTMLElement>)]) {
      if (id) holder.setAttribute('aria-activedescendant', id);
      else holder.removeAttribute('aria-activedescendant');
    }
  };
  const highlight = (index: number, scroll = false): void => {
    if (index === active) return;
    active = index;
    paint();
    if (scroll) o.items()[index]?.scrollIntoView({ block: 'nearest' });
    o.onHighlight?.(index);
  };
  const stopRest = (): void => {
    window.clearTimeout(resting);
    resting = 0;
    restingOn = -1;
  };

  const pick = (index: number, how: 'pointer' | 'keyboard'): void => {
    const item = o.items()[index];
    if (!item || isOff(item, index)) return;
    if (opens(item, index)) {
      stopRest();
      subRow = index;
      o.onSubmenu?.(index, how === 'keyboard');
    } else o.onAction?.(index, how);
  };

  const rowOf = (target: EventTarget | null): number => {
    if (!(target instanceof Node)) return -1;
    return o.items().findIndex((item) => item.contains(target));
  };
  const onMove = (event: PointerEvent, over: EventTarget | null = event.target): void => {
    window.clearTimeout(safeTimer);
    const at = rowOf(over);
    const p = { x: event.clientX, y: event.clientY };
    if (at >= 0 && at === subRow && openSub()) {
      apex = { ...p, at: performance.now() };
      tellPath(null);
    } else if (onSafePath(p)) {
      // Cutting the corner toward the submenu: the rows crossed are not its business. Should the pointer stop
      // here, what it rests on counts once the safe path is over.
      const target = event.target;
      const left = (apex?.at ?? 0) + (o.safePath ?? SAFE_PATH) - performance.now();
      safeTimer = window.setTimeout(
        () => {
          apex = null;
          onMove(new PointerEvent('pointermove', { clientX: p.x, clientY: p.y }), target);
        },
        Math.max(0, left),
      );
      return;
    }
    // Over no row (a separator, the padding, on into the open submenu): the pointer's highlight goes, a
    // keyboard one stays (the browser moves a still pointer when the menu opens under it), and nothing is
    // about to open or close.
    if (at < 0) {
      if (pointerRow >= 0) highlight(-1);
      pointerRow = -1;
      stopRest();
      return;
    }
    pointerRow = at;
    highlight(at);
    if (at === restingOn) return;
    // Resting on a row with a submenu opens it; resting on another row closes the open one.
    window.clearTimeout(resting);
    restingOn = at;
    const item = o.items()[at];
    if (!item || isOff(item, at)) return;
    resting = window.setTimeout(() => {
      resting = 0;
      if (opens(item, at)) {
        subRow = at;
        apex = null;
        o.onSubmenu?.(at, false);
      } else {
        subRow = -1;
        o.onSubmenuClose?.();
      }
    }, o.rest ?? REST);
  };
  const onLeave = (): void => {
    // A submenu about to open stays shut; one already open stays open (the pointer may be on its way there).
    stopRest();
    if (pointerRow >= 0) highlight(-1);
    pointerRow = -1;
  };
  const onClick = (event: MouseEvent): void => {
    const at = rowOf(event.target);
    if (at >= 0) pick(at, 'pointer');
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.isComposing) return;
    const items = o.items();
    const typing = isTyping(event.target);
    const item = items[active];
    if (event.key === 'Escape') return; // The layer's: it closes the top menu only.
    if (event.key === 'Tab') {
      event.preventDefault();
      o.onClose?.('tab');
    } else if (event.key === 'ArrowRight' && item && opens(item, active)) {
      event.preventDefault();
      pick(active, 'keyboard');
    } else if (event.key === 'ArrowLeft' && o.submenu) {
      event.preventDefault();
      o.onClose?.('left');
    } else if (event.key === 'Enter' || (event.key === ' ' && !typing)) {
      event.preventDefault();
      if (active >= 0) pick(active, 'keyboard');
    } else {
      keys.update({
        count: items.length,
        page: 0,
        disabled: (i) => {
          const it = items[i];
          return it ? isOff(it, i) : true;
        },
        // A search field types; Home and End move its caret.
        label: typing || o.typeahead === false ? undefined : (i) => items[i]?.textContent.trim() ?? '',
      });
      const moved = typing && (event.key === 'Home' || event.key === 'End') ? null : keys.move(event, active);
      if (moved && !moved.blocked) highlight(moved.index, true);
      if (moved || !typing) event.preventDefault();
    }
    // Every key is the menu's while it is open: none reaches the page under it.
    event.stopPropagation();
  };

  el.setAttribute('role', el.getAttribute('role') ?? 'menu');
  el.tabIndex = -1;
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);
  el.addEventListener('click', onClick);
  el.addEventListener('keydown', onKey);
  const layer: OpenLayer = openLayer({
    inside: () => [el, ...(o.inside?.() ?? [])],
    origin: o.origin,
    opener: o.opener,
    onDismiss: (reason) => {
      o.onClose?.(reason);
    },
  });
  highlight(o.start ?? -1, true);
  paint();

  return {
    active: () => active,
    typed: () => keys.typed(),
    highlight: (index) => {
      highlight(index, true);
    },
    update(next) {
      o = next;
      paint();
    },
    dispose(restoreFocus = true) {
      stopRest();
      window.clearTimeout(safeTimer);
      layer.close(restoreFocus);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.removeEventListener('click', onClick);
      el.removeEventListener('keydown', onKey);
      for (const item of o.items()) item.removeAttribute('data-highlighted');
      el.removeAttribute('aria-activedescendant');
    },
  };
}
