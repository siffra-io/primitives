import { createEffect, createSignal, onCleanup } from 'solid-js';
import { combobox, type Combobox, type ComboboxOptions } from '../core/combobox.ts';

/**
 * Combobox for a Solid tree: an `input` ref for the field and a `list` ref for its list (which may come and
 * go, under a `Show`). `active` is the highlighted choice, as a signal. The options are read again whenever
 * what they read changes.
 */
export function createCombobox(options: () => ComboboxOptions): {
  readonly input: (el: HTMLInputElement) => void;
  readonly list: (el: HTMLElement) => void;
  readonly active: () => number;
  readonly highlight: (index: number) => void;
} {
  const [active, setActive] = createSignal(-1);
  let field: HTMLInputElement | null = null;
  let list: HTMLElement | null = null;
  let handle: Combobox | null = null;
  const withActive = (next: ComboboxOptions): ComboboxOptions => ({
    ...next,
    onHighlight: (index) => {
      setActive(index);
      next.onHighlight?.(index);
    },
  });
  /** The options as the effect last read them: the handle is made with those, never a read in a ref. */
  let latest: ComboboxOptions | undefined;
  const start = (): void => {
    if (!latest) return;
    handle?.dispose();
    handle = field && list ? combobox(field, list, withActive(latest)) : null;
  };
  // Made here, never in a ref callback: Solid allows no effect or cleanup there.
  createEffect(options, (next) => {
    const first = !latest;
    latest = next;
    if (first || !handle) start();
    else handle.update(withActive(next));
  });
  onCleanup(() => {
    handle?.dispose();
    handle = null;
  });
  return {
    active,
    highlight: (index) => {
      if (handle) handle.highlight(index);
      else setActive(index);
    },
    input: (el) => {
      field = el;
      start();
    },
    list: (el) => {
      list = el;
      start();
    },
  };
}
