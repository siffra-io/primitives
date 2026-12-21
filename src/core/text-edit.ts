/**
 * Text edit: a value edited in place in a real text field, as a spreadsheet cell is. Behaviour only.
 *
 * The draft lives in a real `input` or `textarea`, so the caret, the selection, undo and IME are the browser's.
 * An edit opens three ways: typing replaces the value (the field opens empty and the key lands in it), a press
 * puts the caret where it was pressed (`{ x }`), or F2 and a double press select the whole text (`all`).
 *
 * Enter and Tab save, Shift+Enter and Shift+Tab save and go back, Escape cancels and the old value is back, a
 * press outside saves. With `lines` (a note), Enter is a new line, and Escape saves as a press outside does.
 * When the edit was opened by typing, an arrow key saves and moves on, as in a spreadsheet; once the caret is
 * placed by hand (a press in the field, F2, Home, End) the arrows are the caret's. A key an IME is composing
 * with is the IME's, Enter included.
 *
 * A save can be refused with a reason: the edit stays open (`data-refused` on the field, `onRefused` with the
 * words) until the text changes. A save may answer later (a promise): it is sent once, whatever asks again.
 *
 * The field gets `data-editing` while an edit is open, `data-dirty` once its text differs from the value,
 * `data-refused` while a save is refused and `data-composing` while an IME composes.
 */

/** The field an edit happens in. */
export type TextField = HTMLInputElement | HTMLTextAreaElement;

/** How an edit opens: emptied (typing), the caret at the end, the whole text selected, or the caret at a point. */
export type EditStart = 'replace' | 'end' | 'all' | { readonly x: number };

/** How an edit ended. */
export type EditLeave =
  | { readonly by: 'enter' | 'tab'; readonly back: boolean; readonly held: boolean }
  | { readonly by: 'arrow'; readonly direction: 'up' | 'down' | 'left' | 'right'; readonly held: boolean }
  | { readonly by: 'escape' | 'elsewhere' };

/** One value to edit. */
export interface EditTarget {
  /** The value as it is: what Escape puts back, and what a save is compared with. */
  readonly original: string;
  /** Several lines: Enter is a new line; Escape saves. */
  readonly lines?: boolean;
  /** An arrow key saves and moves on, until the caret is placed by hand. Default: when opened by typing. */
  readonly arrowsLeave?: boolean;
  /**
   * Saves a changed text. Answer nothing to accept it, a reason (or a promise of one, or of null) to refuse it.
   */
  save: (text: string) => string | null | undefined | Promise<string | null>;
  /** The edit is over: move the selection and focus on. `saved` is false when nothing changed or it was cancelled. */
  done: (how: EditLeave, saved: boolean) => void;
}

export interface TextEditOptions<T extends EditTarget> {
  /** The field (it may change between edits). */
  readonly field: () => TextField | null | undefined;
  /**
   * False: the field's keys and typing are handed over by you (`key`, `typed`), after your own handlers (a
   * formula's suggestions, pointing at cells). Presses are yours too (`touched`, `save`). Default true.
   */
  readonly listen?: boolean;
  /** A key before the edit's own Enter, Tab and Escape; true when you took it. */
  readonly onKey?: (event: KeyboardEvent, target: T) => boolean;
  /** The text as it will be saved (a formula's references spelled right). Default: as typed. */
  readonly prepare?: (text: string, target: T) => string;
  /** The field holds the draft and is about to take focus: fit it, or draw it over its value. */
  readonly onOpen?: (field: TextField, target: T) => void;
  /** The draft changed by typing (or by an IME still composing: see the event's `isComposing`). */
  readonly onInput?: (text: string, target: T, event: Event) => void;
  /** A save was refused (its words), or the refusal is over (null). */
  readonly onRefused?: (reason: string | null) => void;
}

export interface TextEdit<T extends EditTarget> {
  /** Opens an edit, from inside the key or pointer event that asked: the field has focus when it returns. */
  open(target: T, start: EditStart): void;
  /** The open edit, or null. */
  target(): T | null;
  /** The caret was placed by hand: the arrows are the caret's from now on. */
  touched(): void;
  /** Saves the open edit, as a press outside does. */
  save(): void;
  /** Ends the edit as Enter would, with a text of your choosing (a picked suggestion). */
  pick(text: string): void;
  /** Cancels the open edit: the value stays as it was. */
  cancel(): void;
  /** A key on the field, with `listen: false`. */
  key(event: KeyboardEvent): void;
  /** The field's input event, with `listen: false`. */
  typed(event: Event): void;
  dispose(): void;
}

const DIRECTIONS: Readonly<Record<string, 'up' | 'down' | 'left' | 'right' | undefined>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** The field's font as a canvas takes it. Spelled out: the computed `font` shorthand is empty in Chromium. */
export function fontOf(field: HTMLElement): string {
  const style = getComputedStyle(field);
  return `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
}

/** The character position nearest to `x` on the screen, measured in the field's own font and at its own scale. */
export function caretAt(field: TextField, x: number): number {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return field.value.length;
  const style = getComputedStyle(field);
  ctx.font = fontOf(field);
  const width = (text: string): number => ctx.measureText(text).width;
  // In the field's own px: a zoomed surface scales them on the screen.
  const edge = field.getBoundingClientRect();
  const at = ((x - edge.left) * field.offsetWidth) / (edge.width || 1);
  const pad = parseFloat(style.paddingLeft);
  const start = style.textAlign === 'right' ? field.offsetWidth - pad - width(field.value) : pad - field.scrollLeft;
  let best = 0;
  for (let i = 1; i <= field.value.length; i++) {
    if (
      Math.abs(start + width(field.value.slice(0, i)) - at) < Math.abs(start + width(field.value.slice(0, best)) - at)
    )
      best = i;
  }
  return best;
}

export function textEdit<T extends EditTarget>(options: TextEditOptions<T>): TextEdit<T> {
  const o = options;
  let open: T | null = null;
  /** The arrows save and move on, until the caret is placed by hand. */
  let leaving = false;
  /** The edit whose save was sent and not yet answered. */
  let waiting: T | null = null;
  /** The field the listeners are on. */
  let on: HTMLElement | null = null;

  const mark = (name: string, set: boolean): void => {
    on?.toggleAttribute(name, set);
  };
  const refuse = (reason: string | null): void => {
    mark('data-refused', reason !== null);
    o.onRefused?.(reason);
  };

  const end = (how: EditLeave, saved: boolean): void => {
    const was = open;
    if (!was) return;
    open = null;
    const wasRefused = on?.hasAttribute('data-refused') === true;
    for (const name of ['data-editing', 'data-dirty', 'data-refused', 'data-composing']) mark(name, false);
    if (wasRefused) o.onRefused?.(null);
    detach();
    was.done(how, saved);
  };

  const commit = (how: EditLeave, typed?: string): void => {
    const now = open;
    if (!now) return;
    const raw = typed ?? o.field()?.value ?? '';
    const text = o.prepare ? o.prepare(raw, now) : raw;
    if (text === now.original) {
      end(how, false);
      return;
    }
    // One save at a time: a second ask (a press heard twice) must not send the text again.
    if (waiting === now) return;
    const answer = now.save(text);
    if (answer === null || answer === undefined) {
      end(how, true);
      return;
    }
    if (typeof answer === 'string') {
      // Refused on the way to somewhere else: nobody is there to fix it, so the value stays as it was.
      if (how.by === 'elsewhere') end(how, false);
      else refuse(answer);
      return;
    }
    waiting = now;
    void answer.then((reason) => {
      if (waiting === now) waiting = null;
      if (open !== now) return;
      if (reason === null || how.by === 'elsewhere') end(how, reason === null);
      else refuse(reason);
    });
  };

  const key = (event: KeyboardEvent): void => {
    const now = open;
    if (!now) return;
    // A key an IME is composing with is the IME's, Enter included.
    if (event.isComposing || event.key === 'Process') return;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    const direction = DIRECTIONS[event.key];
    if (direction && leaving && plain && !event.shiftKey && !now.lines) {
      event.preventDefault();
      commit({ by: 'arrow', direction, held: event.repeat });
      return;
    }
    // F2 turns an edit opened by typing into one where the arrows move the caret; so do Home and End.
    if (event.key === 'F2' && leaving) {
      leaving = false;
      event.preventDefault();
      return;
    }
    if (event.key === 'Home' || event.key === 'End') leaving = false;
    if (o.onKey?.(event, now)) {
      event.preventDefault();
      return;
    }
    if (!plain) return;
    if (now.lines && event.key === 'Enter') return;
    if (now.lines && event.key === 'Escape') commit({ by: 'escape' });
    else if (event.key === 'Enter' || event.key === 'Tab')
      commit({ by: event.key === 'Enter' ? 'enter' : 'tab', back: event.shiftKey, held: event.repeat });
    else if (event.key === 'Escape') end({ by: 'escape' }, false);
    else return;
    event.preventDefault();
  };

  const typed = (event: Event): void => {
    const field = o.field();
    const now = open;
    if (!field || !now) return;
    mark('data-dirty', field.value !== now.original);
    if (on?.hasAttribute('data-refused')) refuse(null);
    o.onInput?.(field.value, now, event);
  };

  const onKey = (event: KeyboardEvent): void => {
    key(event);
  };
  const onInput = (event: Event): void => {
    typed(event);
  };
  const onCompose = (event: CompositionEvent): void => {
    mark('data-composing', event.type === 'compositionstart');
  };
  const onPressIn = (): void => {
    leaving = false;
  };
  const onPressOut = (event: PointerEvent): void => {
    if (on && event.target instanceof Node && !on.contains(event.target)) commit({ by: 'elsewhere' });
  };

  function attach(input: TextField): void {
    detach();
    const field: HTMLElement = input;
    on = field;
    field.addEventListener('compositionstart', onCompose);
    field.addEventListener('compositionend', onCompose);
    if (o.listen === false) return;
    field.addEventListener('keydown', onKey);
    field.addEventListener('input', onInput);
    field.addEventListener('pointerdown', onPressIn);
    document.addEventListener('pointerdown', onPressOut, true);
  }
  function detach(): void {
    if (!on) return;
    on.removeEventListener('compositionstart', onCompose);
    on.removeEventListener('compositionend', onCompose);
    on.removeEventListener('keydown', onKey);
    on.removeEventListener('input', onInput);
    on.removeEventListener('pointerdown', onPressIn);
    document.removeEventListener('pointerdown', onPressOut, true);
    on = null;
  }

  return {
    open(target, start) {
      const field = o.field();
      if (!field) return;
      if (open) commit({ by: 'elsewhere' });
      open = target;
      leaving = target.arrowsLeave ?? start === 'replace';
      attach(field);
      // Setting the value (not typing it) also empties the field's undo history: its undo stops at this text.
      field.value = start === 'replace' ? '' : target.original;
      mark('data-editing', true);
      mark('data-dirty', field.value !== target.original);
      o.onOpen?.(field, target);
      field.focus({ preventScroll: true });
      const caret = typeof start === 'object' ? caretAt(field, start.x) : field.value.length;
      field.setSelectionRange(start === 'all' ? 0 : caret, caret);
    },
    target: () => open,
    touched: () => {
      leaving = false;
    },
    save: () => {
      commit({ by: 'elsewhere' });
    },
    pick: (text) => {
      commit({ by: 'enter', back: false, held: false }, text);
    },
    cancel: () => {
      end({ by: 'escape' }, false);
    },
    key,
    typed,
    dispose: () => {
      open = null;
      detach();
    },
  };
}
