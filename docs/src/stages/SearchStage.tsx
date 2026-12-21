/**
 * Search field's stage: type to filter 40 fruits; matches go bold, the rest fall away (120 ms,
 * exit). Down dives into the list, its highlight dropping in (80 ms). Escape clears, the text wiping right to
 * left (80 ms); Escape again closes the list. Nothing matching shows one sentence, no icon.
 */
import { For, Show, createEffect, createSignal, untrack } from 'solid-js';
import { createListFocus, createSearchField } from '@siffralabs/primitives/solid';
import { matchParts } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './search.module.css';

export const FRUITS = [
  'Apple',
  'Apricot',
  'Avocado',
  'Banana',
  'Banner',
  'Bilberry',
  'Blackberry',
  'Blackcurrant',
  'Blueberry',
  'Boysenberry',
  'Cantaloupe',
  'Cherry',
  'Clementine',
  'Cloudberry',
  'Coconut',
  'Cranberry',
  'Damson',
  'Date',
  'Dragonfruit',
  'Durian',
  'Elderberry',
  'Feijoa',
  'Fig',
  'Gooseberry',
  'Grape',
  'Grapefruit',
  'Guava',
  'Honeydew',
  'Huckleberry',
  'Jackfruit',
  'Kiwi',
  'Kumquat',
  'Lemon',
  'Lime',
  'Lychee',
  'Mango',
  'Mulberry',
  'Nectarine',
  'Orange',
  'Papaya',
];

export function SearchStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  const [query, setQuery] = createSignal('');
  const [open, setOpen] = createSignal(true);
  let input: HTMLInputElement | undefined;
  let wipe: HTMLElement | undefined;
  let list: HTMLElement | undefined;
  const rows: HTMLElement[] = [];

  const shown = (): string[] => FRUITS.filter((f) => matchParts(f, query()) !== null);
  /** The same, for the list's keys: they ask from inside an effect, which must not read a signal. */
  let shownNow: readonly string[] = FRUITS;
  createEffect(shown, (now) => {
    shownNow = now;
  });
  const place = (fruit: string): number => shown().indexOf(fruit);

  const field = createSearchField(() => ({
    onSearch: (q) => {
      setQuery(q);
      setOpen(true);
      if (q === '') return;
      // Counted from q: the signal just written may still read as before.
      const n = FRUITS.filter((f) => matchParts(f, q) !== null).length;
      kit.log(n === 0 ? `search · “${q}” · nothing` : `search · “${q}” · ${String(n)} of 40`, n === 0, 'search ·');
    },
    onEscape: () => {
      setOpen(false);
      kit.log('close · Esc again, the list goes');
    },
    onDive: () => {
      if (!open() || shown().length === 0) return;
      keys.set(0);
      list?.focus();
      kit.log('dive · ↓ into the list');
    },
  }));

  /**
   * The text wipes away right to left, from a copy over the field, as Escape clears it. Heard in the capture
   * phase: the field claims Escape, and has cleared itself, by the time a plain listener would hear it.
   */
  const wipeOut = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !input || !wipe || input.value === '') return;
    wipe.textContent = input.value;
    wipe.removeAttribute('data-wiping');
    wipe.getBoundingClientRect(); // restarts the wipe
    wipe.setAttribute('data-wiping', '');
    kit.log('clear · Esc, the text wipes away');
  };

  const rowOf = (fruit: string): HTMLElement | undefined => rows[FRUITS.indexOf(fruit)];
  const keys = createListFocus(() => ({
    items: () => shownNow.map(rowOf).filter((r): r is HTMLElement => r !== undefined),
    focus: 'virtual',
    wrap: false,
    label: false,
    onBlocked: (move) => {
      // Up from the first row: back into the field.
      if (move.key === 'previous') input?.focus();
    },
  }));

  return (
    <div class={styles.stage}>
      <div class={styles.fieldWrap}>
        <input
          ref={(el) => {
            input = el;
            el.addEventListener('keydown', wipeOut, true);
            field.ref(el);
          }}
          class={styles.field}
          placeholder="Search 40 fruits"
          aria-label="Search fruits"
          role="combobox"
          aria-expanded={open() ? 'true' : 'false'}
          aria-controls="fruit-results"
          data-subject=""
          spellcheck="false"
          autocomplete="off"
        />
        <span ref={(el) => (wipe = el)} class={styles.wipe} aria-hidden="true" />
      </div>
      <Show when={open()}>
        <div
          ref={(el) => {
            list = el;
            keys.ref(el);
          }}
          id="fruit-results"
          class={styles.results}
          role="listbox"
          aria-label="Fruits"
          tabindex="-1"
          style={{ '--shown': String(shown().length) }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              input?.focus();
              kit.log('back · Esc, to the field');
            } else if (event.key === 'Enter') {
              const fruit = shown()[keys.active()];
              if (fruit && input) {
                input.value = fruit;
                input.dispatchEvent(new InputEvent('input', { bubbles: true }));
                input.focus();
                kit.log(`pick · ${fruit}`);
              }
            }
          }}
        >
          <For each={FRUITS}>
            {(fruit) => {
              const parts = (): [string, string, string] | null => matchParts(fruit, query());
              // A row that falls away stays where it was while it fades: it never jumps to the top first.
              let last = FRUITS.indexOf(fruit);
              const at = (): number => {
                const now = place(fruit);
                if (now >= 0) last = now;
                return last;
              };
              return (
                <span
                  ref={(el) => (rows[FRUITS.indexOf(fruit)] = el)}
                  id={`fruit-${fruit}`}
                  class={styles.row}
                  role="option"
                  aria-selected="false"
                  aria-hidden={parts() ? undefined : 'true'}
                  data-out={parts() ? undefined : ''}
                  style={{ '--at': String(at()) }}
                >
                  {parts()?.[0] ?? fruit}
                  <b>{parts()?.[1] ?? ''}</b>
                  {parts()?.[2] ?? ''}
                </span>
              );
            }}
          </For>
          <Show when={shown().length === 0}>
            <p class={styles.none}>Nothing called “{query().trim()}”.</p>
          </Show>
        </div>
      </Show>
    </div>
  );
}
