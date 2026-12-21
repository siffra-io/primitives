import { createEffect, createSignal, onCleanup, type Accessor } from 'solid-js';
import { listFocus, type ListFocus, type ListFocusOptions } from '../core/list-keys.ts';

export interface SolidListFocus {
  /** The `ref` of the container whose keys move through the items. */
  readonly ref: (el: HTMLElement) => void;
  /** The active item's index, -1 for none. */
  readonly active: Accessor<number>;
  /** Makes `index` active (and focuses it when roving). */
  readonly set: (index: number, focus?: boolean) => void;
}

/** List keys for a Solid tree. The options are read again whenever what they read changes. */
export function createListFocus(options: () => ListFocusOptions): SolidListFocus {
  const [active, setActive] = createSignal(-1);
  let handle: ListFocus | null = null;
  const withActive = (next: ListFocusOptions): ListFocusOptions => ({
    ...next,
    onMove: (index, move) => {
      setActive(index);
      next.onMove?.(index, move);
    },
  });
  /** The container, and the options as the effect last read them: the handle is made with those. */
  let box: HTMLElement | null = null;
  let latest: ListFocusOptions | undefined;
  const start = (): void => {
    if (!box || !latest) return;
    handle?.dispose();
    handle = listFocus(box, withActive(latest));
  };
  // Made here, never in the ref callback: Solid allows no effect or cleanup there.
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
    set: (index, focus) => handle?.set(index, focus),
    ref: (el) => {
      box = el;
      start();
    },
  };
}
