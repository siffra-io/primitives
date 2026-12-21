/**
 * Canvas press: what a press means on a surface of many things (a board, a canvas, a document), behaviour only.
 *
 * The app marks elements on the surface as targets and says, for each, what a press, a double press and a menu
 * press do there. Canvas press owns the order every press goes through, so no target has to repeat it:
 *
 * 1. A press inside an element that owns its presses (a text field, a button, anything matching `ownsPress`)
 *    is left to that element entirely: nothing below runs, and it takes focus as it always does. A menu press
 *    is left to it only when it owns its menu too (`ownsMenu`, by default the same elements).
 * 2. Otherwise keyboard focus stays where it is (the browser would move it to the press), unless the target says
 *    `focus: 'take'`.
 * 3. `intercept` may claim the press first (a mode that gives every press its own meaning for a while).
 * 4. `commit` runs, so work that is open somewhere (a text being edited) is finished before the press acts. A
 *    target with `keepsWork` skips it.
 * 5. The innermost target under the press hears it; one that answers `false` passes it to the target around it.
 *
 * The modifiers come as words (`extend` for Shift, `add` for ⌘ on a Mac or Ctrl elsewhere, `alt`), the same on
 * every computer. A menu press is the second button, or Control with the first on a Mac, and it acts on the
 * press, not the release; the keyboard's menu key (or Shift+F10) asks the focused target the same way. The
 * browser's own context menu never shows on the surface. Drags, what a target draws, and what is selected are
 * the app's: Canvas press only says which target was pressed, how, and in which order.
 */
import { asksMenu, modifiersOf, platform, type Modifiers, type Platform } from './platform.ts';

export type CanvasPressKind = 'press' | 'double' | 'menu';

export interface CanvasPressEvent {
  readonly kind: CanvasPressKind;
  /** The target element that hears it. */
  readonly target: HTMLElement;
  /** Where it was, in window px. A menu asked by the keyboard is at the target's bottom left. */
  readonly x: number;
  readonly y: number;
  readonly modifiers: Modifiers;
  /** Mouse, pen, touch, or keyboard (a menu key). */
  readonly source: 'mouse' | 'pen' | 'touch' | 'keyboard';
  /** The browser's event, for what the target needs beyond this (pointer capture, the element under it). */
  readonly event: Event;
}

/** What a target does; each answers `false` to pass the press to the target around it (anything else keeps it). */
export interface CanvasTarget {
  readonly press?: (press: CanvasPressEvent) => unknown;
  readonly double?: (press: CanvasPressEvent) => unknown;
  readonly menu?: (press: CanvasPressEvent) => unknown;
  /** `keep` (the default) leaves keyboard focus where it is; `take` lets the press move it here. */
  readonly focus?: 'keep' | 'take';
  /** A press here doesn't finish the open work (a press inside the editor that holds it). */
  readonly keepsWork?: boolean;
}

export interface CanvasPressOptions {
  /** May claim a press before any target; true when it did. Asked for every kind. */
  readonly intercept?: (press: CanvasPressEvent) => boolean;
  /** Finishes open work before a press acts. */
  readonly commit?: (press: CanvasPressEvent) => void;
  /** Elements that own their presses. Default: text fields, buttons, links, and `[data-owns-press]`. */
  readonly ownsPress?: string;
  /**
   * Elements that keep their own menu press (the browser's menu in a text field, say). Default: the elements that
   * own their presses. Any other menu press inside a target is the target's.
   */
  readonly ownsMenu?: string;
  /** Whose modifier conventions to use; default this computer's. */
  readonly platform?: Platform;
}

export interface CanvasPress {
  /** Listens on a surface: presses inside it go through the order. Answers how to stop. */
  attach(surface: HTMLElement): () => void;
  /** Makes an element a target, before or after the surface is attached. Answers how to take it away. */
  target(el: HTMLElement, target: CanvasTarget): () => void;
  /** Changes options; the ones left out stay. */
  update(options: CanvasPressOptions): void;
}

export const OWNS_PRESS =
  'input, textarea, select, button, a[href], [contenteditable=""], [contenteditable="true"], [data-owns-press]';

export function canvasPress(initial: CanvasPressOptions = {}): CanvasPress {
  let o: CanvasPressOptions = { ...initial };
  const targets = new WeakMap<Element, CanvasTarget>();
  return {
    attach: (surface) => listen(surface, () => o, targets),
    target(el, target) {
      targets.set(el, target);
      return () => {
        if (targets.get(el) === target) targets.delete(el);
      };
    },
    update(next) {
      o = { ...o, ...next };
    },
  };
}

function listen(
  surface: HTMLElement,
  options: () => CanvasPressOptions,
  targets: WeakMap<Element, CanvasTarget>,
): () => void {
  /** A pointer's menu press was heard on the press: the browser's contextmenu that follows is only stopped. */
  let pointerMenu = false;

  const ownedBy = (node: EventTarget | null, selector: string): boolean => {
    const el = node instanceof Element ? node : node instanceof Node ? node.parentElement : null;
    const owner = el?.closest(selector);
    return Boolean(owner && surface.contains(owner));
  };
  const pressOwner = (): string => options().ownsPress ?? OWNS_PRESS;
  const owned = (node: EventTarget | null): boolean => ownedBy(node, pressOwner());
  const ownsMenu = (node: EventTarget | null): boolean => ownedBy(node, options().ownsMenu ?? pressOwner());
  /** The targets under a node, innermost first. */
  const chain = (node: EventTarget | null): [HTMLElement, CanvasTarget][] => {
    const out: [HTMLElement, CanvasTarget][] = [];
    let el: Element | null = node instanceof Element ? node : node instanceof Node ? node.parentElement : null;
    while (el && surface.contains(el)) {
      const t = targets.get(el);
      if (t && el instanceof HTMLElement) out.push([el, t]);
      el = el.parentElement;
    }
    return out;
  };
  const source = (event: Event): CanvasPressEvent['source'] => {
    if (!(event instanceof PointerEvent)) return event.type === 'contextmenu' ? 'keyboard' : 'mouse';
    // A pointerdown is a PointerEvent; a contextmenu may be one too, from the keyboard (pointerId -1).
    if (event.type === 'contextmenu' && event.pointerId < 0) return 'keyboard';
    return event.pointerType === 'touch' ? 'touch' : event.pointerType === 'pen' ? 'pen' : 'mouse';
  };

  /** Runs one press through the order. True when something heard it. */
  const run = (kind: CanvasPressKind, event: MouseEvent, at?: { x: number; y: number }): boolean => {
    const under = chain(event.target);
    const first = under[0];
    if (!first) return false;
    const make = (el: HTMLElement): CanvasPressEvent => ({
      kind,
      target: el,
      x: at?.x ?? event.clientX,
      y: at?.y ?? event.clientY,
      modifiers: modifiersOf(event, options().platform ?? platform()),
      source: source(event),
      event,
    });
    if (options().intercept?.(make(first[0]))) return true;
    if (kind !== 'double' && !first[1].keepsWork) options().commit?.(make(first[0]));
    for (const [el, t] of under) {
      const hear = t[kind];
      if (hear && hear(make(el)) !== false) return true;
    }
    return false;
  };

  const pointerDown = (event: PointerEvent): void => {
    const on = options().platform ?? platform();
    if (asksMenu(event, on)) {
      if (ownsMenu(event.target)) return;
      pointerMenu = true;
      run('menu', event);
      return;
    }
    if (owned(event.target) || event.button !== 0) return;
    run('press', event);
  };
  const mouseDown = (event: MouseEvent): void => {
    const menu = asksMenu(event, options().platform ?? platform());
    if (menu ? ownsMenu(event.target) : owned(event.target)) return;
    const first = chain(event.target)[0];
    // The press doesn't move keyboard focus, unless its target takes it.
    if (first?.[1].focus !== 'take') event.preventDefault();
  };
  const doubleClick = (event: MouseEvent): void => {
    if (owned(event.target)) return;
    run('double', event);
  };
  const contextMenu = (event: MouseEvent): void => {
    if (ownsMenu(event.target)) return;
    // Never the browser's menu on the surface.
    event.preventDefault();
    if (pointerMenu) {
      pointerMenu = false;
      return;
    }
    // The menu key or Shift+F10: the focused element's target, under its bottom left.
    const box = event.target instanceof Element ? event.target.getBoundingClientRect() : null;
    run('menu', event, { x: box?.left ?? 0, y: box?.bottom ?? 0 });
  };

  surface.addEventListener('pointerdown', pointerDown);
  surface.addEventListener('mousedown', mouseDown);
  surface.addEventListener('dblclick', doubleClick);
  surface.addEventListener('contextmenu', contextMenu);
  return () => {
    surface.removeEventListener('pointerdown', pointerDown);
    surface.removeEventListener('mousedown', mouseDown);
    surface.removeEventListener('dblclick', doubleClick);
    surface.removeEventListener('contextmenu', contextMenu);
  };
}
