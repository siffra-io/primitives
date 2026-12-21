/**
 * Tooltip: a short line that names a control, shown while it is hovered or focused from the keyboard.
 * Behaviour only.
 *
 * The first tip waits (`delay`, 500 ms); once one has shown, moving to the next control shows its tip at once,
 * until none has shown for `warm` (800 ms). A press on the control or Escape hides it, and it stays hidden
 * until the pointer leaves and comes back. Touch shows none. A disabled control still gets its tip: mark it
 * `aria-disabled` (Pressable's `disabled` does) rather than the native `disabled`, which some browsers keep
 * from hovering.
 *
 * The tip is an element you draw, one per control or one for the whole page (set its text in `onShow`). It is
 * placed next to the control with Placement (give it `position: fixed` at the window's top left). One tip for
 * many controls: pass `describe: false` and set its text in `onShow`. The tip gets
 * `role="tooltip"`, an id the control names in `aria-describedby`, `data-state` (`open` or `closed`), and
 * `data-instant` when it switched from another tip without waiting (draw no fade then).
 */
import { placeElement, type Align, type Side } from './placement.ts';

export interface TooltipOptions {
  /** The tip's element. */
  readonly tip: () => HTMLElement | null | undefined;
  /** Before the first tip shows, in ms. Default 500. */
  readonly delay?: number;
  /** How long after a tip hides the next one still shows at once, in ms. Default 800. */
  readonly warm?: number;
  /** Which side of the control. Default `bottom`. */
  readonly side?: Side;
  /** Along that side. Default `center`. */
  readonly align?: Align;
  /** Px between the control and the tip. Default 8. */
  readonly offset?: number;
  /** False: the tip is placed by your CSS, not next to the control. Default true. */
  readonly place?: boolean;
  /** False: the tip only repeats the control's name, so it is not named in `aria-describedby`. Default true. */
  readonly describe?: boolean;
  /** No tip now. */
  readonly disabled?: boolean;
  /** It is about to show: set its text here when one tip serves many controls. */
  readonly onShow?: (tip: HTMLElement) => void;
  readonly onHide?: () => void;
}

export interface Tooltip {
  /** True while its tip shows. */
  open(): boolean;
  /** Hides it now (a press elsewhere, a scroll). */
  hide(): void;
  update(options: TooltipOptions): void;
  dispose(): void;
}

const DELAY = 500;
const WARM = 800;

/** The tip showing on the page, any control's, and when the last one hid: shared, so moving along is instant. */
let showing: { hide: (instant: boolean) => void } | null = null;
let hidAt = -Infinity;
let ids = 0;

export function tooltip(trigger: HTMLElement, initial: TooltipOptions): Tooltip {
  let o = initial;
  let open = false;
  let timer = 0;
  /** Pressed or Escaped: no tip until the pointer leaves and comes back. */
  let quiet = false;
  let hovered = false;
  let focused = false;
  const me = {
    hide: (instant: boolean) => {
      hide(instant);
    },
  };

  const tipEl = (): HTMLElement | null => o.tip() ?? null;
  const name = (tip: HTMLElement): void => {
    tip.id ||= `tip-${String(++ids)}`;
    tip.setAttribute('role', 'tooltip');
    if (o.describe === false) trigger.removeAttribute('aria-describedby');
    else trigger.setAttribute('aria-describedby', tip.id);
  };

  const show = (instant: boolean): void => {
    window.clearTimeout(timer);
    timer = 0;
    const tip = tipEl();
    if (!tip || open || o.disabled) return;
    if (showing && showing !== me) showing.hide(true);
    showing = me;
    open = true;
    name(tip);
    o.onShow?.(tip);
    tip.toggleAttribute('data-instant', instant);
    if (o.place !== false) {
      placeElement(tip, trigger, { side: o.side ?? 'bottom', align: o.align ?? 'center', offset: o.offset ?? 8 });
    }
    tip.dataset.state = 'open';
    document.addEventListener('keydown', onEscape, true);
  };
  function hide(instant = false): void {
    window.clearTimeout(timer);
    timer = 0;
    if (!open) return;
    open = false;
    if (showing === me) {
      showing = null;
      hidAt = performance.now();
    }
    const tip = tipEl();
    if (tip) {
      tip.toggleAttribute('data-instant', instant);
      tip.dataset.state = 'closed';
    }
    document.removeEventListener('keydown', onEscape, true);
    o.onHide?.();
  }
  /** Shows at once when a tip is showing or just hid; otherwise after the delay. */
  const ask = (): void => {
    if (quiet || open || o.disabled) return;
    const warm = showing !== null || performance.now() - hidAt < (o.warm ?? WARM);
    if (warm) show(true);
    else if (!timer)
      timer = window.setTimeout(() => {
        show(false);
      }, o.delay ?? DELAY);
  };
  const drop = (): void => {
    if (!hovered && !focused) hide();
  };

  const onEnter = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    hovered = true;
    ask();
  };
  const onLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    hovered = false;
    quiet = false;
    drop();
  };
  const onDown = (): void => {
    quiet = true;
    hide();
  };
  const onFocus = (): void => {
    // Keyboard focus only: a click's focus is not asking for a name.
    if (!trigger.matches(':focus-visible')) return;
    focused = true;
    ask();
  };
  const onBlur = (): void => {
    focused = false;
    quiet = false;
    drop();
  };
  function onEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    // Not claimed: a menu or dialog around it closes on the same Escape.
    quiet = true;
    hide();
  }

  trigger.addEventListener('pointerenter', onEnter);
  trigger.addEventListener('pointerleave', onLeave);
  trigger.addEventListener('pointerdown', onDown);
  trigger.addEventListener('focus', onFocus);
  trigger.addEventListener('blur', onBlur);
  const first = tipEl();
  if (first) {
    name(first);
    first.dataset.state ??= 'closed';
  }

  return {
    open: () => open,
    hide: () => {
      hide();
    },
    update(next) {
      o = next;
      if (o.disabled) hide(true);
      const tip = tipEl();
      if (tip) name(tip);
    },
    dispose() {
      hide(true);
      trigger.removeEventListener('pointerenter', onEnter);
      trigger.removeEventListener('pointerleave', onLeave);
      trigger.removeEventListener('pointerdown', onDown);
      trigger.removeEventListener('focus', onFocus);
      trigger.removeEventListener('blur', onBlur);
      if (trigger.getAttribute('aria-describedby') === tipEl()?.id) trigger.removeAttribute('aria-describedby');
    },
  };
}
