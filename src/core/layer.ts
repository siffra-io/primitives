/**
 * Layer: something that opens over the page (a menu, a popover, a list of choices, a dialog), behaviour only.
 *
 * Open layers form a stack. A press outside a layer, or Escape, asks it to go (`onDismiss`); what that means
 * is yours: close it, save it, ignore it. A press is checked from the top layer down: every layer it is outside
 * of is asked, until one that holds it, so a press in a parent closes only the child above it. Escape asks the
 * top layer only, and never when something inside already took it (a text field cancelling its edit).
 *
 * When a layer closes, keyboard focus goes back to where it was before it opened, if focus was inside the
 * layer or has fallen to the page (the layer's element was removed, or a press outside landed on nothing that
 * takes focus); a press that moved focus to something else keeps it there. With `trapFocus`, Tab and Shift+Tab stay inside.
 */

export type DismissReason = 'outside' | 'escape';

export interface LayerOptions {
  /** The elements that are the layer: a press in any of them is not outside. Read at each press. */
  readonly inside: () => readonly (Element | null | undefined)[];
  /** A press outside, or Escape that nothing inside took. */
  readonly onDismiss?: (reason: DismissReason, event: Event) => void;
  /**
   * What opened the layer (a field's value, a button). A press on it while the layer is open only closes the layer:
   * the press is swallowed, so the opener doesn't open it again.
   */
  readonly opener?: () => Element | null | undefined;
  /** Where focus returns. Default: what has focus when the layer opens. */
  readonly origin?: Element | null;
  /** Tab and Shift+Tab go round the layer's first element and never leave it (a dialog). */
  readonly trapFocus?: boolean;
}

export interface OpenLayer {
  /** What had focus before the layer opened, where it returns. */
  readonly origin: Element | null;
  /** Whether no layer is open above this one. */
  readonly top: boolean;
  /** Takes the layer away. Focus goes back to the origin unless `restoreFocus` is false. */
  close(restoreFocus?: boolean): void;
  update(options: Partial<LayerOptions>): void;
}

interface Entry {
  options: LayerOptions;
  readonly origin: Element | null;
}

const stack: Entry[] = [];

const holds = (entry: Entry, target: Node): boolean =>
  entry.options.inside().some((el) => el?.contains(target) ?? false);

/** The click that ends a press swallowed on an opener; dropped at the next press. */
let swallowing: ((event: MouseEvent) => void) | null = null;

function swallow(event: PointerEvent, opener: Element): void {
  event.stopPropagation();
  event.preventDefault();
  const click = (next: MouseEvent): void => {
    window.removeEventListener('click', click, true);
    swallowing = null;
    if (next.target instanceof Node && opener.contains(next.target)) {
      next.stopPropagation();
      next.preventDefault();
    }
  };
  swallowing = click;
  window.addEventListener('click', click, true);
}

function press(event: PointerEvent): void {
  if (swallowing) {
    window.removeEventListener('click', swallowing, true);
    swallowing = null;
  }
  const target = event.target;
  if (!(target instanceof Node)) return;
  for (const entry of [...stack].reverse()) {
    if (holds(entry, target)) return;
    // A layer an earlier one closed while it was asked is not asked again.
    if (!stack.includes(entry)) continue;
    const opener = entry.options.opener?.();
    entry.options.onDismiss?.('outside', event);
    // A press on what opened it only closes it.
    if (opener?.contains(target)) {
      swallow(event, opener);
      return;
    }
  }
}

const TABBABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

function trap(entry: Entry, event: KeyboardEvent): void {
  const root = entry.options.inside()[0];
  if (!root) return;
  const all = [...root.querySelectorAll<HTMLElement>(TABBABLE)].filter((el) => el.getClientRects().length > 0);
  const [first, last] = [all[0], all[all.length - 1]];
  if (!first || !last) {
    event.preventDefault();
    return;
  }
  const now = document.activeElement;
  const out = !(now instanceof Node) || !root.contains(now);
  if (event.shiftKey && (out || now === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (out || now === last)) {
    event.preventDefault();
    first.focus();
  }
}

function key(event: KeyboardEvent): void {
  const top = stack[stack.length - 1];
  if (!top || event.isComposing) return;
  if (event.key === 'Tab' && top.options.trapFocus) {
    trap(top, event);
    return;
  }
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  event.preventDefault();
  top.options.onDismiss?.('escape', event);
}

/** Opens a layer on top of the ones open now. */
export function openLayer(options: LayerOptions): OpenLayer {
  const entry: Entry = {
    options: { ...options },
    origin: options.origin === undefined ? document.activeElement : options.origin,
  };
  if (stack.length === 0) {
    // Capture: the layer hears a press before what was pressed acts on it.
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('keydown', key);
  }
  stack.push(entry);
  return {
    origin: entry.origin,
    get top() {
      return stack[stack.length - 1] === entry;
    },
    close(restoreFocus = true) {
      const at = stack.indexOf(entry);
      if (at < 0) return;
      stack.splice(at, 1);
      if (stack.length === 0) {
        window.removeEventListener('pointerdown', press, true);
        window.removeEventListener('keydown', key);
      }
      const focused = document.activeElement;
      // Focus fell to the page (its element was removed, or a press outside landed on nothing that takes focus):
      // nobody else has it, so it goes back too.
      const lost = focused === null || focused === document.body;
      if (!restoreFocus || !(lost || (focused instanceof Node && holds(entry, focused)))) return;
      const origin = entry.origin;
      if (origin instanceof HTMLElement && origin.isConnected && origin !== document.body)
        origin.focus({ preventScroll: true });
      else if (focused instanceof HTMLElement) focused.blur();
    },
    update(next) {
      entry.options = { ...entry.options, ...next };
    },
  };
}

/** Whether any layer is open: its Escape comes first, before the page's own (a popover opened by a press). */
export const layerOpen = (): boolean => stack.length > 0;

/**
 * Whether an open layer holds keyboard focus. Code that moves focus on its own (after a late answer, say) can
 * ask first, so it never takes the keys from an open menu.
 */
export const layerHasFocus = (): boolean => {
  const focused = document.activeElement;
  return focused instanceof Node && stack.some((entry) => holds(entry, focused));
};
