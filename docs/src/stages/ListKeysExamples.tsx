/** The small live examples under List keys' stage. */
import { For, createSignal } from 'solid-js';
import { createListFocus } from '@siffralabs/primitives/solid';
import { listKeys } from '@siffralabs/primitives';
import styles from './list-examples.module.css';

/** A toolbar: Left and Right go along it, and it is one Tab stop. */
export function Toolbar() {
  const tools = ['Bold', 'Italic', 'Underline', 'Strike', 'Code'];
  const els: HTMLElement[] = [];
  const keys = createListFocus(() => ({ items: () => els, layout: 'horizontal', label: false }));
  return (
    <div ref={keys.ref} class={styles.toolbar} role="toolbar" aria-label="Text style">
      <For each={tools}>
        {(tool) => (
          <button ref={(el) => (els[tools.indexOf(tool)] = el)} class={styles.tool} type="button">
            {tool}
          </button>
        )}
      </For>
    </div>
  );
}

/** A list under a field: the caret never leaves the field, Up and Down move the highlight. */
export function UnderAField() {
  const all = ['Average', 'Count', 'Index', 'Lookup', 'Maximum', 'Minimum', 'Sum'];
  const [typed, setTyped] = createSignal('');
  const [on, setOn] = createSignal(0);
  const shown = (): string[] => all.filter((f) => f.toLowerCase().includes(typed().toLowerCase()));
  const keys = listKeys({ count: 0 });
  return (
    <div class={styles.under}>
      <input
        class={styles.field}
        aria-label="Function"
        placeholder="Type to filter"
        role="combobox"
        aria-expanded="true"
        aria-controls="under-list"
        aria-activedescendant={shown()[on()] ? `under-${shown()[on()] ?? ''}` : undefined}
        onInput={(event) => {
          setTyped(event.currentTarget.value);
          setOn(0);
        }}
        onKeyDown={(event) => {
          // Only Up and Down: Home, End and the letters stay the field's.
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
          keys.update({ count: shown().length });
          const moved = keys.move(event, on());
          if (!moved) return;
          event.preventDefault();
          setOn(moved.index);
        }}
      />
      <div id="under-list" class={styles.rows} role="listbox" aria-label="Functions">
        <For each={shown()}>
          {(name, i) => (
            <span id={`under-${name}`} class={styles.row} role="option" aria-selected={i() === on() ? 'true' : 'false'}>
              {name}
            </span>
          )}
        </For>
      </div>
    </div>
  );
}

/** A grid of swatches: four arrows, Home and End along the row, Ctrl+Home and Ctrl+End to the corners. */
export function Swatches() {
  const colours = ['orange', 'yellow', 'green', 'blue', 'pink', 'ink', 'stage', 'paper'];
  const els: HTMLElement[] = [];
  const keys = createListFocus(() => ({ items: () => els, layout: 'grid', columns: 4, label: false }));
  return (
    <div ref={keys.ref} class={styles.swatches} role="grid" aria-label="Colours">
      <For each={colours}>
        {(colour, i) => (
          <button
            ref={(el) => (els[colours.indexOf(colour)] = el)}
            class={styles.swatch}
            type="button"
            aria-label={colour}
            data-colour={colour}
            aria-pressed={keys.active() === i() ? 'true' : 'false'}
          />
        )}
      </For>
    </div>
  );
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * A month: rows that start mid-week (each day carries its row and column), Left and Right on across weeks, and
 * a blocked move at the month's edge turns the page to the same weekday, or the next day, in the month beside.
 */
export function Month() {
  const [first, setFirst] = createSignal(new Date(2026, 10, 1));
  const [day, setDay] = createSignal(26);
  const length = (): number => new Date(first().getFullYear(), first().getMonth() + 1, 0).getDate();
  const offset = (): number => (first().getDay() + 6) % 7;
  const els: HTMLElement[] = [];
  const keys = listKeys({ count: 0 });
  const across: Record<string, number> = { next: 1, previous: -1, down: 7, up: -7 };
  const focus = (): void => {
    requestAnimationFrame(() => els[day()]?.focus());
  };
  return (
    <div class={styles.month}>
      <span class={styles.monthName}>
        {MONTH_NAMES[first().getMonth()]} {first().getFullYear()}
      </span>
      <div
        class={styles.days}
        role="grid"
        aria-label={MONTH_NAMES[first().getMonth()]}
        style={{ '--offset': String(offset() + 1) }}
        onKeyDown={(event) => {
          keys.update({
            count: length(),
            layout: 'grid',
            flow: true,
            cell: (i) => ({ row: Math.floor((i + offset()) / 7), col: (i + offset()) % 7 }),
          });
          const moved = keys.move(event, day() - 1);
          if (!moved) return;
          event.preventDefault();
          if (!moved.blocked) setDay(moved.index + 1);
          else {
            // Off the month's edge: the month beside, on the date the key meant.
            const to = new Date(first().getFullYear(), first().getMonth(), day() + (across[moved.key] ?? 0));
            setFirst(new Date(to.getFullYear(), to.getMonth(), 1));
            setDay(to.getDate());
          }
          focus();
        }}
      >
        <For each={Array.from({ length: length() }, (_, i) => i + 1)}>
          {(d: number) => (
            <button
              ref={(el) => (els[d] = el)}
              class={styles.day}
              type="button"
              tabindex={d === day() ? 0 : -1}
              aria-selected={d === day() ? 'true' : 'false'}
              onClick={() => setDay(d)}
            >
              {d}
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
