import { createEffect, onCleanup } from 'solid-js';
import { createDrag, type Drag, type DragOptions } from '../core/drag.ts';

export interface SolidDrag {
  /** The `ref` of an element whose presses begin the drag. Leave it off to begin from presses heard elsewhere. */
  readonly ref: (el: HTMLElement) => void;
  /** The drag itself: `begin(event, holder)` from a press heard elsewhere, `cancel()`, `held`, `dragging`. */
  readonly drag: Drag;
}

/** Drag for a Solid tree. The options are read again whenever what they read changes. */
export function createDraggable(options: () => DragOptions = () => ({})): SolidDrag {
  // Made with no options; the effect hands it the options it read before any press can reach it.
  const drag = createDrag();
  // Made here, with the ref, never in the ref callback: Solid allows no effect or cleanup there.
  const stops: (() => void)[] = [];
  createEffect(options, (next) => {
    drag.update(next);
  });
  onCleanup(() => {
    drag.cancel();
    for (const stop of stops.splice(0)) stop();
  });
  return {
    drag,
    ref: (el) => {
      stops.push(drag.attach(el));
    },
  };
}
