/**
 * List keys: how the keyboard moves through a set of items, a list or a grid. Behaviour only.
 *
 * `listKeys` decides: given a key and where you are, which item is next. Arrows follow the layout, Home and End
 * jump, PageUp and PageDown move a page, typing finds the next item whose label starts with what was typed, and
 * disabled items are skipped. It knows nothing of elements, so it serves a list whose focus stays in a field
 * (a menu under its search line) as well as one whose items take focus.
 *
 * `listFocus` is that, on elements: the active item gets `data-active`, and either takes focus itself (roving:
 * only it has `tabindex="0"`) or is named by the container's `aria-activedescendant` (virtual: focus stays put).
 */

export type ListLayout = 'vertical' | 'horizontal' | 'both' | 'grid';

export interface ListKeysOptions {
  /** How many items. */
  readonly count: number;
  /**
   * Which arrows move: Up/Down (`vertical`, the default), Left/Right (`horizontal`), either (`both`), or all four
   * over rows of `columns` items (`grid`).
   */
  readonly layout?: ListLayout;
  /** Items in a row, for `grid`. */
  readonly columns?: number;
  /**
   * For a grid whose rows are not all the same length, or do not start in the first column (a month of days, a
   * palette of uneven rows): where each item sits. Items stay in reading order. Up and Down keep the column,
   * taking the nearest one in a row that does not reach it. Overrides `columns`.
   */
  readonly cell?: (index: number) => { readonly row: number; readonly col: number };
  /** In a grid, Left and Right go on into the next or previous row at a row's end (a month of days). */
  readonly flow?: boolean;
  /** Past the last item comes the first, and back. Default true for a list, false for a grid. */
  readonly wrap?: boolean;
  /** Items the keys pass over. */
  readonly disabled?: (index: number) => boolean;
  /** An item's words, for typing to find it. Without it, typing is not the list's. */
  readonly label?: (index: number) => string;
  /** How far PageUp and PageDown move. Default 10 in a list; in a grid, off unless given. */
  readonly page?: number;
  /** How long typed letters are kept, in ms. Default 1000. */
  readonly typeaheadFor?: number;
}

export type ListKey = 'next' | 'previous' | 'up' | 'down' | 'first' | 'last' | 'page' | 'type';

export interface ListMove {
  /** Where it goes. The same as where it was when nothing further was there (`blocked`). */
  readonly index: number;
  /** Which kind of key moved it. */
  readonly key: ListKey;
  /** It went past one end and came in at the other. */
  readonly wrapped: boolean;
  /** How many disabled items it passed over. */
  readonly skipped: number;
  /** There was nowhere to go: at an end without wrap, or nothing typed matches. */
  readonly blocked: boolean;
  /** What has been typed so far, for `type`. */
  readonly typed: string;
}

export interface ListKeys {
  /** Where `event` takes the keyboard from `from` (-1 for none yet), or null when the key is not the list's. */
  move(event: KeyboardEvent, from: number): ListMove | null;
  /** What has been typed so far, '' once it has been cleared. */
  typed(): string;
  /** Forgets what was typed. */
  clear(): void;
  update(options: ListKeysOptions): void;
}

const TYPEAHEAD_FOR = 1000;

export function listKeys(initial: ListKeysOptions): ListKeys {
  let o = initial;
  let typed = '';
  let timer = 0;

  const clear = (): void => {
    clearTimeout(timer);
    typed = '';
  };
  const off = (index: number): boolean => o.disabled?.(index) ?? false;

  /** From `from`, `by` at a time until an item that is not disabled, within the list (or the grid's row). */
  const walk = (from: number, by: number, key: ListKey, inRow = false): ListMove => {
    const count = o.count;
    const grid = (o.layout ?? 'vertical') === 'grid';
    const wrap = o.wrap ?? !grid;
    const cols = Math.max(1, o.columns ?? 1);
    let at = from;
    let wrapped = false;
    let skipped = 0;
    for (let tries = 0; tries < count; tries++) {
      let next = at + by;
      if (inRow && (Math.floor(next / cols) !== Math.floor(at / cols) || next < 0 || next >= count)) {
        // Off the row's end: back in at its other end, in the same row.
        if (!wrap) break;
        const row = at - (at % cols);
        const width = Math.min(cols, count - row);
        next = row + ((((at - row + by) % width) + width) % width);
        wrapped = true;
      } else if (next < 0 || next >= count) {
        if (!wrap) break;
        if (grid && Math.abs(by) === cols && cols > 1) {
          // Off the top or bottom: back in at the other end of the same column.
          const col = at % cols;
          const lastRow = Math.floor((count - 1 - col) / cols) * cols;
          next = next < 0 ? lastRow + col : col;
        } else next = (next + count) % count;
        wrapped = true;
      }
      at = next;
      if (at === from) break;
      if (!off(at)) return { index: at, key, wrapped, skipped, blocked: false, typed: '' };
      skipped++;
    }
    return { index: from, key, wrapped: false, skipped: 0, blocked: true, typed: '' };
  };

  /** The first item that is not disabled from `start`, going `by`. */
  const edge = (start: number, by: number, key: ListKey, stop: number): ListMove | null => {
    let skipped = 0;
    for (let at = start; by > 0 ? at <= stop : at >= stop; at += by) {
      if (!off(at)) return { index: at, key, wrapped: false, skipped, blocked: false, typed: '' };
      skipped++;
    }
    return null;
  };

  const find = (from: number, letter: string): ListMove => {
    const label = o.label;
    clearTimeout(timer);
    typed += letter.toLowerCase();
    timer = window.setTimeout(clear, o.typeaheadFor ?? TYPEAHEAD_FOR);
    // The same letter again goes on to the next item with it; more letters narrow the one it is on.
    const first = typed.charAt(0);
    const same = typed === first.repeat(typed.length);
    const words = same ? first : typed;
    const start = same || from < 0 ? from + 1 : from;
    const count = o.count;
    for (let i = 0; i < count; i++) {
      const at = (((start + i) % count) + count) % count;
      if (!off(at) && label?.(at).toLowerCase().startsWith(words))
        return { index: at, key: 'type', wrapped: false, skipped: 0, blocked: false, typed };
    }
    return { index: from, key: 'type', wrapped: false, skipped: 0, blocked: true, typed };
  };

  /** A grid of cells: arrows and Home/End by row and column. */
  const byCell = (from: number, k: string, cell: NonNullable<ListKeysOptions['cell']>): ListMove | null => {
    const count = o.count;
    const wrap = o.wrap ?? false;
    const all = Array.from({ length: count }, (_, i) => ({ i, ...cell(i) }));
    const here = all[from];
    if (!here) return null;
    const result = (index: number, key: ListKey, wrapped: boolean, skipped: number): ListMove =>
      index === from
        ? { index: from, key, wrapped: false, skipped: 0, blocked: true, typed: '' }
        : { index, key, wrapped, skipped, blocked: false, typed: '' };
    const inRow = (row: number): typeof all => all.filter((c) => c.row === row).sort((a, b) => a.col - b.col);

    if (o.flow && (k === 'ArrowLeft' || k === 'ArrowRight'))
      return walk(from, k === 'ArrowRight' ? 1 : -1, k === 'ArrowRight' ? 'next' : 'previous');
    if (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'Home' || k === 'End') {
      const row = inRow(here.row);
      const on = row.filter((c) => !off(c.i));
      const key: ListKey =
        k === 'ArrowRight' ? 'next' : k === 'ArrowLeft' ? 'previous' : k === 'Home' ? 'first' : 'last';
      if (k === 'Home') return result(on[0]?.i ?? from, key, false, 0);
      if (k === 'End') return result(on[on.length - 1]?.i ?? from, key, false, 0);
      const ahead =
        k === 'ArrowRight' ? row.filter((c) => c.col > here.col) : row.filter((c) => c.col < here.col).reverse();
      const at = ahead.findIndex((c) => !off(c.i));
      const found = ahead[at];
      if (found) return result(found.i, key, false, at);
      const round = k === 'ArrowRight' ? on[0] : on[on.length - 1];
      return result(wrap && round ? round.i : from, key, true, 0);
    }

    // Up and Down: the same column in the next row that has it free; a shorter row gives its nearest.
    const by = k === 'ArrowDown' ? 1 : -1;
    const key: ListKey = by > 0 ? 'down' : 'up';
    const rows = [...new Set(all.map((c) => c.row))].sort((a, b) => a - b);
    const ahead = rows.filter((r) => (by > 0 ? r > here.row : r < here.row));
    if (by < 0) ahead.reverse();
    const behind = rows.filter((r) => (by > 0 ? r <= here.row : r >= here.row));
    if (by < 0) behind.reverse();
    let skipped = 0;
    for (const [list, wrapped] of [
      [ahead, false],
      [wrap ? behind : [], true],
    ] as const) {
      for (const r of list) {
        const row = inRow(r);
        const same = row.find((c) => c.col === here.col);
        if (same && !off(same.i)) return result(same.i, key, wrapped, skipped);
        if (same) {
          skipped++;
          continue;
        }
        const near = row
          .filter((c) => !off(c.i))
          .sort((a, b) => Math.abs(a.col - here.col) - Math.abs(b.col - here.col) || a.col - b.col)[0];
        if (near) return result(near.i, key, wrapped, skipped);
      }
    }
    return result(from, key, false, 0);
  };

  const move = (event: KeyboardEvent, from: number): ListMove | null => {
    const layout = o.layout ?? 'vertical';
    const count = o.count;
    if (count === 0 || event.isComposing) return null;
    const grid = layout === 'grid';
    const cols = grid ? Math.max(1, o.columns ?? 1) : 1;
    const mod = event.ctrlKey || event.metaKey;
    const plain = !mod && !event.altKey;
    const k = event.key;
    // Nothing active yet: forward starts at the first, back at the last.
    const fresh = (by: number, key: ListKey): ListMove | null =>
      by > 0 ? edge(0, 1, key, count - 1) : edge(count - 1, -1, key, 0);
    const step = (by: number, key: ListKey, inRow = false): ListMove | null =>
      from < 0 ? fresh(by, key) : walk(from, by, key, inRow);

    const arrow = k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowDown' || k === 'ArrowUp';
    if (grid && o.cell && from >= 0 && ((plain && arrow) || (!mod && !event.altKey && (k === 'Home' || k === 'End'))))
      return byCell(from, k, o.cell);
    if (grid && o.cell && from < 0 && plain && arrow)
      return fresh(k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1, 'next');

    const down = layout === 'vertical' || layout === 'both';
    const across = layout === 'horizontal' || layout === 'both';
    if (plain && grid && k === 'ArrowRight') return step(1, 'next', !o.flow);
    if (plain && grid && k === 'ArrowLeft') return step(-1, 'previous', !o.flow);
    if (plain && grid && k === 'ArrowDown') return step(cols, 'down');
    if (plain && grid && k === 'ArrowUp') return step(-cols, 'up');
    if (plain && ((down && k === 'ArrowDown') || (across && k === 'ArrowRight'))) return step(1, 'next');
    if (plain && ((down && k === 'ArrowUp') || (across && k === 'ArrowLeft'))) return step(-1, 'previous');
    if (!event.altKey && (k === 'Home' || k === 'End')) {
      const first = k === 'Home';
      if (grid && !mod && from >= 0) {
        // In a grid, Home and End go to the row's ends; with Ctrl, the grid's.
        const row = from - (from % cols);
        const last = Math.min(row + cols, count) - 1;
        return first ? edge(row, 1, 'first', last) : edge(last, -1, 'last', row);
      }
      return first ? edge(0, 1, 'first', count - 1) : edge(count - 1, -1, 'last', 0);
    }
    const page = o.page ?? (grid ? 0 : 10);
    if (plain && page > 0 && (k === 'PageDown' || k === 'PageUp')) {
      const by = k === 'PageDown' ? 1 : -1;
      const target = Math.max(0, Math.min(count - 1, (from < 0 ? 0 : from) + by * page));
      return edge(target, by, 'page', by > 0 ? count - 1 : 0) ?? edge(target, -by, 'page', by > 0 ? 0 : count - 1);
    }
    if (o.label && plain && k.length === 1 && (k !== ' ' || typed !== '')) return find(from, k);
    return null;
  };

  return {
    move,
    typed: () => typed,
    clear,
    update(next) {
      o = next;
    },
  };
}

export interface ListFocusOptions extends Omit<ListKeysOptions, 'count' | 'disabled' | 'label'> {
  /** The items, in order. */
  readonly items: () => readonly HTMLElement[];
  /**
   * `roving` (the default): the active item takes focus, and is the only one Tab stops on. `virtual`: focus stays
   * on the container (or a field in it) and the container names the active item in `aria-activedescendant`.
   */
  readonly focus?: 'roving' | 'virtual';
  /** Items the keys pass over. Default: `disabled` or `aria-disabled="true"`. */
  readonly disabled?: (item: HTMLElement, index: number) => boolean;
  /** An item's words for typing to find it. Default its text; `false` turns typing off. */
  readonly label?: ((item: HTMLElement, index: number) => string) | false;
  /** Each time the active item changes, by a key or by `set`. */
  readonly onMove?: (index: number, move: ListMove | null) => void;
  /** A key that went nowhere: at an end, or nothing typed matched. */
  readonly onBlocked?: (move: ListMove) => void;
}

export interface ListFocus {
  /** The active item's index, -1 for none. */
  active(): number;
  /** Makes `index` active (and focuses it, when roving and `focus` is true). */
  set(index: number, focus?: boolean): void;
  update(options: ListFocusOptions): void;
  dispose(): void;
}

/** List keys on a container of elements. Keys are heard on the container; handled ones are prevented. */
export function listFocus(container: HTMLElement, initial: ListFocusOptions): ListFocus {
  let o = initial;
  let active = -1;
  const isOff = (item: HTMLElement): boolean =>
    item.hasAttribute('disabled') || item.getAttribute('aria-disabled') === 'true';
  const keysOf = (): ListKeysOptions => {
    const items = o.items();
    const label = o.label;
    return {
      ...o,
      count: items.length,
      disabled: (i) => {
        const item = items[i];
        return item ? (o.disabled ?? isOff)(item, i) : true;
      },
      label:
        label === false
          ? undefined
          : (i) => {
              const item = items[i];
              return item ? (label ? label(item, i) : item.textContent.trim()) : '';
            },
    };
  };
  const keys = listKeys(keysOf());

  const paint = (): void => {
    const items = o.items();
    const roving = (o.focus ?? 'roving') === 'roving';
    // Nothing active yet: the first item that is not disabled is the one Tab reaches.
    const stop = active >= 0 ? active : items.findIndex((item, i) => !(o.disabled ?? isOff)(item, i));
    items.forEach((item, i) => {
      item.toggleAttribute('data-active', i === active);
      if (roving) item.tabIndex = i === stop ? 0 : -1;
    });
    if (!roving) {
      const id = items[active]?.id;
      if (id) container.setAttribute('aria-activedescendant', id);
      else container.removeAttribute('aria-activedescendant');
    }
  };
  const set = (index: number, focus = true, move: ListMove | null = null): void => {
    const changed = index !== active;
    active = index;
    paint();
    const item = o.items()[index];
    if (item && (o.focus ?? 'roving') === 'roving' && focus) item.focus();
    else item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (changed || move) o.onMove?.(index, move);
  };

  const onKey = (event: KeyboardEvent): void => {
    if (event.defaultPrevented) return;
    keys.update(keysOf());
    const move = keys.move(event, active);
    if (!move) return;
    event.preventDefault();
    if (move.blocked) o.onBlocked?.(move);
    else set(move.index, true, move);
  };
  // A pressed or tabbed-to item becomes the active one.
  const onFocus = (event: FocusEvent): void => {
    const items = o.items();
    const at = items.findIndex((item) => item === event.target || item.contains(event.target as Node));
    const item = items[at];
    if (item && at !== active && !(o.disabled ?? isOff)(item, at)) set(at, false);
  };
  container.addEventListener('keydown', onKey);
  container.addEventListener('focusin', onFocus);
  paint();
  // Again once the items are there: a framework may hand over the container before its items exist, and a
  // roving list must always leave exactly one item for Tab to reach.
  queueMicrotask(paint);

  return {
    active: () => active,
    set: (index, focus = true) => {
      set(index, focus);
    },
    update(next) {
      o = next;
      paint();
    },
    dispose() {
      keys.clear();
      container.removeEventListener('keydown', onKey);
      container.removeEventListener('focusin', onFocus);
    },
  };
}
