import { createEffect, onCleanup } from 'solid-js';
import { toggle, type Toggle, type ToggleOptions } from '../core/toggle.ts';

/**
 * Toggle as a `ref`: `<button ref={createToggle(() => ({ kind: 'switch', checked: on(), onChange: setOn }))}>`.
 * The options are read again whenever what they read changes.
 */
export function createToggle(options: () => ToggleOptions = () => ({})): (el: HTMLElement) => void {
  const handles = new Set<Toggle>();
  // Made here, never in the ref callback: Solid allows no effect or cleanup there.
  /**
   * The options as the effect last read them, and elements whose ref came before that first read: a handle is
   * made with what the effect read, never with a read in the ref callback.
   */
  let latest: ToggleOptions | undefined;
  const waiting: HTMLElement[] = [];
  createEffect(options, (next) => {
    latest = next;
    for (const handle of handles) handle.update(next);
    for (const el of waiting.splice(0)) handles.add(toggle(el, next));
  });
  onCleanup(() => {
    for (const handle of handles) handle.dispose();
    handles.clear();
  });
  return (el) => {
    if (latest) handles.add(toggle(el, latest));
    else waiting.push(el);
  };
}
