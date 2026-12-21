import { createEffect, onCleanup } from 'solid-js';
import { pressable, type Pressable, type PressableOptions } from '../core/pressable.ts';

/**
 * Pressable as a `ref`: `<button ref={createPressable(() => ({ onPress, disabled }))}>`. The options are read
 * again whenever what they read changes. The effect that reads them is made here, with the ref, never inside
 * the ref callback (Solid allows no effect there).
 */
export function createPressable(options: () => PressableOptions = () => ({})): (el: HTMLElement) => void {
  const handles = new Set<Pressable>();
  /**
   * The options as the effect last read them, and elements whose ref came before that first read: a handle is
   * made with what the effect read, never with a read in the ref callback.
   */
  let latest: PressableOptions | undefined;
  const waiting: HTMLElement[] = [];
  createEffect(options, (next) => {
    latest = next;
    for (const handle of handles) handle.update(next);
    for (const el of waiting.splice(0)) handles.add(pressable(el, next));
  });
  onCleanup(() => {
    for (const handle of handles) handle.dispose();
    handles.clear();
  });
  return (el) => {
    if (latest) handles.add(pressable(el, latest));
    else waiting.push(el);
  };
}
