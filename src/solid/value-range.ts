import { createEffect, onCleanup } from 'solid-js';
import { valueRange, type ValueRange, type ValueRangeOptions } from '../core/value-range.ts';

/**
 * Value range for a Solid tree: a `track` ref and a `knob` ref (the knob sits inside the track). The options
 * are read again whenever what they read changes.
 */
export function createValueRange(options: () => ValueRangeOptions): {
  readonly track: (el: HTMLElement) => void;
  readonly knob: (el: HTMLElement) => void;
  /** The value it shows now (mid-drag, the one under the pointer). Not reactive: read it in a handler. */
  readonly value: () => number;
} {
  let track: HTMLElement | null = null;
  let knob: HTMLElement | null = null;
  let range: ValueRange | null = null;
  /** The options as the effect last read them: the range is made with those, never a read in a ref. */
  let latest: ValueRangeOptions | undefined;
  const start = (): void => {
    if (!track || !knob || range || !latest) return;
    range = valueRange(track, knob, latest);
  };
  // Made here, never in the ref callback: Solid allows no effect or cleanup there.
  createEffect(options, (next) => {
    latest = next;
    if (range) range.update(next);
    else start();
  });
  onCleanup(() => {
    range?.dispose();
    range = null;
  });
  return {
    track: (el) => {
      track = el;
      start();
    },
    knob: (el) => {
      knob = el;
      start();
    },
    value: () => range?.value() ?? latest?.value ?? latest?.min ?? 0,
  };
}
