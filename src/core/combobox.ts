/**
 * Combobox: a text field with a list of choices under it (a command palette, a formula's suggestions, a
 * filtered pick list). The field is an input, a textarea or an editable element (a rich text editor's / menu). Behaviour only, made of List keys; pair it with a Search field to filter as you type.
 *
 * Focus stays in the field the whole time. ↑ ↓ move one highlight through the list, wrapping; Home, End and
 * the letters stay the field's. The pick keys (Enter by default) pick the highlighted choice. The pointer
 * highlights a choice only once it really moves (a list opening under a still pointer highlights nothing),
 * and a click picks it without taking focus from the field. Escape asks to close when you listen for it.
 *
 * The field gets `role="combobox"`, `aria-controls`, `aria-expanded` and `aria-activedescendant`; the list
 * `role="listbox"`; each choice `role="option"`, `aria-selected` and `data-highlighted` on the highlighted one.
 */
import { listKeys } from './list-keys.ts';

export interface ComboboxOptions {
  /** The choices shown now, in order. */
  readonly items: () => readonly HTMLElement[];
  /** Whether the list is open. Default true. */
  readonly open?: boolean;
  /** A choice picked: a pick key on the highlight, or a click. */
  readonly onPick?: (index: number, how: 'pointer' | 'keyboard') => void;
  /** Keys that pick the highlighted choice. Default `['Enter']` (a formula's list: `['Tab']`). */
  readonly pickKeys?: readonly string[];
  /** Escape while open. Without it, Escape is not the combobox's. */
  readonly onEscape?: () => void;
  /** Choices passed over and not picked. Default: `aria-disabled="true"`. */
  readonly disabled?: (item: HTMLElement, index: number) => boolean;
  /** ↑ from the first goes to the last, and back. Default true. */
  readonly wrap?: boolean;
  /** Each time the highlight changes. */
  readonly onHighlight?: (index: number) => void;
  /**
   * False: the combobox does not listen to the field's keys itself. Hand it each key with `key()` from your own
   * handler (a field whose keys already go through an editor, so the order is yours). Default true.
   */
  readonly listen?: boolean;
  /**
   * What the pointer does over a choice. `highlight` (the default): moving it there highlights it. `none`: it
   * leaves the highlight alone (draw your own hover); a click still picks.
   */
  readonly pointer?: 'highlight' | 'none';
}

export interface Combobox {
  /** The highlighted choice, -1 for none. */
  active(): number;
  /** Moves the highlight (the first match once something is typed, say). */
  highlight(index: number): void;
  /** A key on the field, with `listen: false`: true when the combobox took it. */
  key(event: KeyboardEvent): boolean;
  update(options: ComboboxOptions): void;
  dispose(): void;
}

let ids = 0;

export function combobox(input: HTMLElement, list: HTMLElement, initial: ComboboxOptions): Combobox {
  let o = initial;
  let active = -1;
  const keys = listKeys({ count: 0 });
  /** What the field had before, put back on dispose. */
  const FIELD = ['role', 'aria-controls', 'aria-expanded', 'aria-autocomplete', 'aria-activedescendant'] as const;
  const had = FIELD.map((name) => input.getAttribute(name));
  const isOff = (item: HTMLElement, i: number): boolean =>
    (o.disabled ?? ((it) => it.getAttribute('aria-disabled') === 'true'))(item, i);

  const paint = (): void => {
    const items = o.items();
    list.id ||= `listbox-${String(++ids)}`;
    list.setAttribute('role', 'listbox');
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-controls', list.id);
    input.setAttribute('aria-expanded', String(o.open !== false));
    input.setAttribute('aria-autocomplete', 'list');
    items.forEach((item, i) => {
      item.id ||= `option-${String(++ids)}`;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(i === active));
      item.toggleAttribute('data-highlighted', i === active);
    });
    const id = o.open === false ? undefined : items[active]?.id;
    if (id) input.setAttribute('aria-activedescendant', id);
    else input.removeAttribute('aria-activedescendant');
  };
  const highlight = (index: number, scroll = false): void => {
    if (index === active) {
      paint();
      return;
    }
    active = index;
    paint();
    if (scroll) o.items()[index]?.scrollIntoView({ block: 'nearest' });
    o.onHighlight?.(index);
  };
  const pick = (index: number, how: 'pointer' | 'keyboard'): void => {
    const item = o.items()[index];
    if (item && !isOff(item, index)) o.onPick?.(index, how);
  };

  const key = (event: KeyboardEvent): boolean => {
    if (event.isComposing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return false;
    if (o.open === false) return false;
    const items = o.items();
    // Nothing to walk: the arrows stay the field's.
    if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && items.length > 0) {
      keys.update({
        count: items.length,
        wrap: o.wrap ?? true,
        disabled: (i) => {
          const it = items[i];
          return it ? isOff(it, i) : true;
        },
      });
      event.preventDefault();
      const moved = keys.move(event, active);
      if (moved && !moved.blocked) highlight(moved.index, true);
      return true;
    }
    if ((o.pickKeys ?? ['Enter']).includes(event.key) && !event.shiftKey && active >= 0 && active < items.length) {
      event.preventDefault();
      pick(active, 'keyboard');
      return true;
    }
    if (event.key === 'Escape' && o.onEscape) {
      event.preventDefault();
      event.stopPropagation();
      o.onEscape();
      return true;
    }
    return false;
  };
  const onKey = (event: KeyboardEvent): void => {
    if (o.listen !== false) key(event);
  };
  const rowOf = (target: EventTarget | null): number =>
    target instanceof Node ? o.items().findIndex((item) => item.contains(target)) : -1;
  const onMove = (event: PointerEvent): void => {
    // Only a pointer that moves: one resting where the list opened, or a list scrolled under it, is not asking.
    if (o.pointer === 'none' || (event.movementX === 0 && event.movementY === 0)) return;
    const at = rowOf(event.target);
    const item = o.items()[at];
    if (item && !isOff(item, at)) highlight(at);
  };
  const onDown = (event: MouseEvent): void => {
    // The field keeps focus (and its caret).
    event.preventDefault();
  };
  const onClick = (event: MouseEvent): void => {
    const at = rowOf(event.target);
    if (at >= 0) pick(at, 'pointer');
  };

  const field: HTMLElement = input;
  field.addEventListener('keydown', onKey);
  list.addEventListener('pointermove', onMove);
  list.addEventListener('mousedown', onDown);
  list.addEventListener('click', onClick);
  paint();

  return {
    active: () => active,
    highlight: (index) => {
      highlight(index, true);
    },
    key,
    update(next) {
      o = next;
      if (active >= o.items().length) active = -1;
      paint();
    },
    dispose() {
      field.removeEventListener('keydown', onKey);
      list.removeEventListener('pointermove', onMove);
      list.removeEventListener('mousedown', onDown);
      list.removeEventListener('click', onClick);
      FIELD.forEach((name, i) => {
        const was = had[i];
        if (was === null || was === undefined) input.removeAttribute(name);
        else input.setAttribute(name, was);
      });
    },
  };
}
