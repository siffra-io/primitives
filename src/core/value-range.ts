/**
 * Value range: a number picked between two ends, by dragging along a track or by keys. A slider, or the
 * stepping under a stepper. Behaviour only.
 *
 * A press on the track jumps the value there and keeps following the pointer; a press on the knob grabs it
 * where it was held. Arrows step, Shift steps ten times as far, Page Up and Page Down a tenth of the range,
 * Home and End go to the ends. Escape mid-drag puts it back. Values snap to `step` from `min`. Past an end the
 * pointer pulls a little (`over`, at most 4 px) so the end is felt. A number field's arrows step with `stepFrom`:
 * from the value itself, keeping its precision, with or without ends. The state goes out as ARIA on the knob, as
 * `data-dragging` on knob and track, and as `--range-share` (0 to 1) and `--range-over` (px) on the track.
 */

export interface RangeBounds {
  readonly min: number;
  readonly max: number;
  /** The smallest move; values snap to it, counted from `min`. Default 1. */
  readonly step?: number;
  /** Page Up and Page Down. Default a tenth of the range, at least one step. */
  readonly page?: number;
}

/** `n` inside the ends and on a step, without float dust (0.1 + 0.2 is 0.3). */
export function snapValue(n: number, b: RangeBounds): number {
  const step = b.step ?? 1;
  const lo = Math.min(b.min, b.max);
  const hi = Math.max(b.min, b.max);
  const on = lo + Math.round((Math.min(hi, Math.max(lo, n)) - lo) / step) * step;
  const places = (String(step).split('.')[1] ?? '').length;
  // A step that does not divide the range: the top end is still reachable.
  return Number(Math.min(hi, on).toFixed(places));
}

/**
 * Where a key moves `from`: arrows one step (Shift ten), Page Up and Down a page, Home and End the ends. Null
 * for any other key.
 */
export function stepValue(from: number, key: string, shift: boolean, b: RangeBounds): number | null {
  const step = (b.step ?? 1) * (shift ? 10 : 1);
  const page = b.page ?? Math.max(b.step ?? 1, (b.max - b.min) / 10);
  const to =
    key === 'ArrowRight' || key === 'ArrowUp'
      ? from + step
      : key === 'ArrowLeft' || key === 'ArrowDown'
        ? from - step
        : key === 'PageUp'
          ? from + page
          : key === 'PageDown'
            ? from - page
            : key === 'Home'
              ? b.min
              : key === 'End'
                ? b.max
                : null;
  return to === null ? null : snapValue(to, b);
}

/** How a number steps from where it is (a number field): no grid to snap to, and the ends are optional. */
export interface NumberStep {
  /** One step. Default 1; Shift steps ten. */
  readonly step?: number;
  /** The ends, when there are any: a step stops there, and Home and End go there. */
  readonly min?: number;
  readonly max?: number;
  /**
   * Decimal places the answer keeps (what the field shows: 8.50 stays two places). Default: as many as the value
   * or the step has.
   */
  readonly places?: number;
}

const placesOf = (n: number): number => (Number.isInteger(n) ? 0 : (String(n).split('.')[1] ?? '').length);

/**
 * Where a key moves `from` in a number field, counted from `from` itself: ↑ and ↓ a step (Shift ten), Page Up and
 * Page Down ten steps, Home and End the ends when there are some. It keeps the value's precision (8.5 + 1 is
 * 9.5, never 10) and stops at an end. Null for any other key, and for Home or End without that end.
 */
export function stepFrom(from: number, key: string, shift: boolean, o: NumberStep = {}): number | null {
  const step = o.step ?? 1;
  const by =
    key === 'ArrowUp'
      ? step * (shift ? 10 : 1)
      : key === 'ArrowDown'
        ? -step * (shift ? 10 : 1)
        : key === 'PageUp'
          ? step * 10
          : key === 'PageDown'
            ? -step * 10
            : 0;
  if (key === 'Home') return o.min ?? null;
  if (key === 'End') return o.max ?? null;
  if (by === 0) return null;
  const places = o.places ?? Math.max(placesOf(from), placesOf(step));
  const to = Number((from + by).toFixed(places));
  return Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, to));
}

/** Where on the way from `min` to `max` the value sits, 0 to 1. */
export function shareOf(n: number, b: RangeBounds): number {
  return b.max === b.min ? 0 : (n - b.min) / (b.max - b.min);
}

export interface RangeMove {
  /** What moved it. */
  readonly source: 'pointer' | 'keyboard';
  /** How far past an end the pointer pulls, in px, signed, at most 4: draw the knob that much further. */
  readonly over: number;
}

export interface ValueRangeOptions extends RangeBounds {
  /** The value, when yours to keep. After a change it shows the new one until you pass a different value. */
  readonly value?: number;
  /** The first value, when it keeps its own. Default `min`. */
  readonly defaultValue?: number;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly disabled?: boolean;
  /** What a screen reader says for a value ("64%"). Default the number. */
  readonly valueText?: (n: number) => string;
  /** Every value it shows while moving, the pull included. Draw it here. */
  readonly onInput?: (n: number, move: RangeMove) => void;
  /** A value kept: on release after a drag, at once for a key. Not called when nothing changed. */
  readonly onChange?: (n: number) => void;
  /** A drag put back (Escape, or the pointer taken away): it shows `n`, the value before the drag, again. */
  readonly onCancel?: (n: number) => void;
}

export interface ValueRange {
  /** The value it shows now (mid-drag, the one under the pointer). */
  value(): number;
  /** True while a pointer drags it. */
  dragging(): boolean;
  update(options: ValueRangeOptions): void;
  dispose(): void;
}

/** The pull past an end: grows quickly, then hardly, and never past 4 px. */
const pull = (px: number): number => Math.sign(px) * 4 * (1 - Math.exp(-Math.abs(px) / 24));

/** A value range on `track` (pressed and dragged along) with `knob` (focused, and the ARIA slider). */
export function valueRange(track: HTMLElement, knob: HTMLElement, initial: ValueRangeOptions): ValueRange {
  let o = initial;
  let own = snapValue(o.defaultValue ?? o.min, o);
  /** A change just made to a value you keep, shown until you pass a new one. */
  let held: number | null = null;
  let drag: { id: number; from: number; grab: number; live: number } | null = null;

  const kept = (): number => held ?? snapValue(o.value ?? own, o);
  const shown = (): number => drag?.live ?? kept();

  const paint = (n: number, over = 0): void => {
    const vertical = o.orientation === 'vertical';
    knob.setAttribute('role', 'slider');
    knob.tabIndex = o.disabled ? -1 : 0;
    knob.setAttribute('aria-valuemin', String(o.min));
    knob.setAttribute('aria-valuemax', String(o.max));
    knob.setAttribute('aria-valuenow', String(n));
    knob.setAttribute('aria-valuetext', o.valueText?.(n) ?? String(n));
    knob.setAttribute('aria-orientation', vertical ? 'vertical' : 'horizontal');
    if (o.disabled) knob.setAttribute('aria-disabled', 'true');
    else knob.removeAttribute('aria-disabled');
    track.toggleAttribute('data-disabled', o.disabled === true);
    track.style.setProperty('--range-share', String(shareOf(n, o)));
    track.style.setProperty('--range-over', `${String(over)}px`);
  };

  /** The value under a pointer, and how far past an end it is. */
  const under = (event: PointerEvent): { n: number; over: number } => {
    const box = track.getBoundingClientRect();
    const vertical = o.orientation === 'vertical';
    const length = vertical ? box.height : box.width;
    if (length === 0) return { n: shown(), over: 0 };
    const along = (vertical ? box.bottom - event.clientY : event.clientX - box.left) - (drag?.grab ?? 0);
    const past = along < 0 ? along : along > length ? along - length : 0;
    return { n: snapValue(o.min + (along / length) * (o.max - o.min), o), over: pull(past) };
  };

  const show = (n: number, move: RangeMove): void => {
    paint(n, move.over);
    o.onInput?.(n, move);
  };
  const keep = (n: number, before: number): void => {
    if (o.value === undefined) own = n;
    else held = n;
    paint(n);
    if (n !== before) o.onChange?.(n);
  };

  const onDown = (event: PointerEvent): void => {
    if (o.disabled || event.button !== 0 || drag) return;
    event.preventDefault();
    knob.focus({ preventScroll: true });
    track.setPointerCapture(event.pointerId);
    const from = kept();
    // Held by the knob: it stays under the pointer where it was grabbed, so it doesn't jump.
    let grab = 0;
    if (event.target instanceof Node && knob.contains(event.target)) {
      const box = knob.getBoundingClientRect();
      grab =
        o.orientation === 'vertical'
          ? box.top + box.height / 2 - event.clientY
          : event.clientX - (box.left + box.width / 2);
    }
    drag = { id: event.pointerId, from, grab, live: from };
    knob.toggleAttribute('data-dragging', true);
    track.toggleAttribute('data-dragging', true);
    const at = under(event);
    drag.live = at.n;
    show(at.n, { source: 'pointer', over: at.over });
  };
  const onMove = (event: PointerEvent): void => {
    if (drag?.id !== event.pointerId) return;
    const at = under(event);
    drag.live = at.n;
    show(at.n, { source: 'pointer', over: at.over });
  };
  const finish = (put: boolean): void => {
    const d = drag;
    if (!d) return;
    drag = null;
    knob.toggleAttribute('data-dragging', false);
    track.toggleAttribute('data-dragging', false);
    if (track.hasPointerCapture(d.id)) track.releasePointerCapture(d.id);
    if (put) {
      paint(d.from);
      o.onCancel?.(d.from);
    } else keep(d.live, d.from);
  };
  const onUp = (event: PointerEvent): void => {
    if (drag?.id === event.pointerId) finish(false);
  };
  const onCancel = (event: PointerEvent): void => {
    if (drag?.id === event.pointerId) finish(true);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (o.disabled || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && drag) {
      event.preventDefault();
      event.stopPropagation();
      finish(true);
      return;
    }
    if (drag) return;
    const from = kept();
    const to = stepValue(from, event.key, event.shiftKey, o);
    if (to === null) return;
    event.preventDefault();
    show(to, { source: 'keyboard', over: 0 });
    keep(to, from);
  };

  track.addEventListener('pointerdown', onDown);
  track.addEventListener('pointermove', onMove);
  track.addEventListener('pointerup', onUp);
  track.addEventListener('pointercancel', onCancel);
  knob.addEventListener('keydown', onKey);
  paint(shown());

  return {
    value: shown,
    dragging: () => drag !== null,
    update(next) {
      if (next.value !== o.value) held = null;
      o = next;
      if (o.disabled && drag) finish(true);
      if (!drag) paint(shown());
    },
    dispose() {
      if (drag) finish(true);
      track.removeEventListener('pointerdown', onDown);
      track.removeEventListener('pointermove', onMove);
      track.removeEventListener('pointerup', onUp);
      track.removeEventListener('pointercancel', onCancel);
      knob.removeEventListener('keydown', onKey);
    },
  };
}
