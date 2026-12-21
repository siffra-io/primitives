import { createEffect, onCleanup } from 'solid-js';
import { tooltip, type Tooltip, type TooltipOptions } from '../core/tooltip.ts';

/**
 * Tooltip as a `ref` for the control: `<button ref={createTooltip(() => ({ tip: () => tipEl }))}>`. The options
 * are read again whenever what they read changes.
 */
export function createTooltip(options: () => TooltipOptions): (el: HTMLElement) => void {
  const handles = new Set<Tooltip>();
  // Made here, never in the ref callback: Solid allows no effect or cleanup there.
  /**
   * The options as the effect last read them, and elements whose ref came before that first read: a handle is
   * made with what the effect read, never with a read in the ref callback.
   */
  let latest: TooltipOptions | undefined;
  const waiting: HTMLElement[] = [];
  createEffect(options, (next) => {
    latest = next;
    for (const handle of handles) handle.update(next);
    for (const el of waiting.splice(0)) handles.add(tooltip(el, next));
  });
  onCleanup(() => {
    for (const handle of handles) handle.dispose();
    handles.clear();
  });
  return (el) => {
    if (latest) handles.add(tooltip(el, latest));
    else waiting.push(el);
  };
}
