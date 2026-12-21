/**
 * Search field: a text field that filters something as you type. Behaviour only.
 *
 * It tells you the query as it changes (never mid-composition, so IME works), and owns the keys around it:
 * Escape clears the text first and asks to close only once it is empty; Down dives into the results; Enter
 * submits. `matchParts` splits a label around what was typed, for drawing the match bold. What is searched,
 * and how the results look, stay yours.
 */

export interface SearchFieldOptions {
  /** The text changed (typed, pasted, cleared). Not called while a composition is open. */
  readonly onSearch?: (query: string) => void;
  /**
   * Escape. `clear-first` (the default): with text, clears it; when empty, `onEscape`. `clear`: clears and
   * `onEscape` at once. `pass`: Escape is not the field's (a layer around it closes).
   */
  readonly escape?: 'clear-first' | 'clear' | 'pass';
  /** Escape on an empty field (or with `clear`, after clearing): leave, or close what it filters. */
  readonly onEscape?: () => void;
  /** Down: into the results. Without it, Down is not the field's. */
  readonly onDive?: () => void;
  /** Enter, with the query. Without it, Enter is not the field's. */
  readonly onSubmit?: (query: string) => void;
}

export interface SearchField {
  /** The query now. */
  value(): string;
  /** Empties the field and says so (`onSearch('')`); focus stays. */
  clear(): void;
  update(options: SearchFieldOptions): void;
  dispose(): void;
}

/** A search field on `input`. It gets `data-empty` while it holds no text. */
export function searchField(input: HTMLInputElement, initial: SearchFieldOptions = {}): SearchField {
  let o = initial;
  const mark = (): void => {
    input.toggleAttribute('data-empty', input.value === '');
  };
  const tell = (): void => {
    mark();
    o.onSearch?.(input.value);
  };
  const clear = (): void => {
    if (input.value === '') return;
    input.value = '';
    tell();
  };

  const onInput = (event: Event): void => {
    if ((event as InputEvent).isComposing) return;
    tell();
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.isComposing || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const escape = o.escape ?? 'clear-first';
    if (event.key === 'Escape' && escape !== 'pass') {
      const had = input.value !== '';
      clear();
      if (!had || escape === 'clear') o.onEscape?.();
      // Claimed: a layer around it must not also close on this Escape.
      event.preventDefault();
      event.stopPropagation();
    } else if (event.key === 'ArrowDown' && o.onDive) {
      event.preventDefault();
      o.onDive();
    } else if (event.key === 'Enter' && o.onSubmit) {
      event.preventDefault();
      o.onSubmit(input.value);
    }
  };

  input.addEventListener('input', onInput);
  input.addEventListener('compositionend', tell);
  input.addEventListener('keydown', onKey);
  mark();

  return {
    value: () => input.value,
    clear,
    update(next) {
      o = next;
    },
    dispose() {
      input.removeEventListener('input', onInput);
      input.removeEventListener('compositionend', tell);
      input.removeEventListener('keydown', onKey);
    },
  };
}

/**
 * A label split around the first place `query` appears in it, ignoring case: `[before, match, after]`, or null
 * when it does not appear. An empty query matches with nothing bold.
 */
export function matchParts(label: string, query: string): [string, string, string] | null {
  const q = query.trim();
  if (q === '') return [label, '', ''];
  const at = label.toLowerCase().indexOf(q.toLowerCase());
  return at < 0 ? null : [label.slice(0, at), label.slice(at, at + q.length), label.slice(at + q.length)];
}
