import { createEffect, onCleanup } from 'solid-js';
import { searchField, type SearchField, type SearchFieldOptions } from '../core/search-field.ts';

/** Search field for a Solid tree: a `ref` for the input. The options are read again whenever they change. */
export function createSearchField(options: () => SearchFieldOptions = () => ({})): {
  readonly ref: (el: HTMLInputElement) => void;
  readonly clear: () => void;
} {
  let field: SearchField | null = null;
  /** The input, and the options as the effect last read them: the field is made with those. */
  let input: HTMLInputElement | null = null;
  let latest: SearchFieldOptions | undefined;
  const start = (): void => {
    if (!input || !latest) return;
    field?.dispose();
    field = searchField(input, latest);
  };
  // Made here, never in the ref callback: Solid allows no effect or cleanup there.
  createEffect(options, (next) => {
    const first = !latest;
    latest = next;
    if (first || !field) start();
    else field.update(next);
  });
  onCleanup(() => {
    field?.dispose();
    field = null;
  });
  return {
    clear: () => field?.clear(),
    ref: (el) => {
      input = el;
      start();
    },
  };
}
