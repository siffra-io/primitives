/**
 * Listbox / Combobox's demo, on its page's stage and on the landing's "Put together" card. Type
 * to filter: the matches go bold and the rest collapse (120 ms, exit). ↓ ↑ walk the list while the field keeps
 * focus; the highlight glides (80 ms). Enter or a click picks: a pick becomes a chip under "Picked" (it grows in,
 * 160 ms, settle), and picking it again, or its ×, takes it off (it shrinks and fades, 120 ms). Escape clears
 * the text first, then closes the list. The Announcer says the count once you stop typing: "3 results".
 */
import { For, Show, createMemo, createSignal, onCleanup } from 'solid-js';
import { createCombobox, createPressable, createSearchField } from '@siffralabs/primitives/solid';
import { announce, matchParts } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './compositions.module.css';
import { CheckIcon, ChevronDownIcon } from '../site/icons.tsx';

const HERBS = ['Banana', 'Basil', 'Bay leaf', 'Cardamom', 'Chive', 'Cinnamon', 'Dill', 'Mint', 'Oregano', 'Saffron'];
/** The count is said once typing pauses this long, in ms. */
const SAY_AFTER = 500;
/** A chip's shrink and fade, in ms. */
const CHIP_OUT = 120;

const noKit: StageKit = { log: () => undefined, slow: () => 1 };

export function ComboDemo(props: { kit?: StageKit; small?: boolean }) {
  const kit = (): StageKit => props.kit ?? noKit;
  let list: HTMLElement | undefined;
  let field: HTMLInputElement | undefined;
  const [query, setQuery] = createSignal('');
  const [open, setOpen] = createSignal(false);
  const [picked, setPicked] = createSignal<readonly string[]>(['Mint']);
  const [leaving, setLeaving] = createSignal<ReadonlySet<string>>(new Set());
  let sayTimer = 0;
  onCleanup(() => {
    window.clearTimeout(sayTimer);
  });

  const shown = createMemo(() => HERBS.filter((h) => matchParts(h, query()) !== null));
  const rows = (): HTMLElement[] =>
    list ? [...list.querySelectorAll<HTMLElement>('[data-option]:not([data-out])')] : [];

  const say = (): void => {
    window.clearTimeout(sayTimer);
    sayTimer = window.setTimeout(() => {
      const n = shown().length;
      const words = n === 0 ? 'No results' : n === 1 ? '1 result' : `${String(n)} results`;
      announce(words);
      kit().log(`announcer · “${words}”`, false, 'announcer');
    }, SAY_AFTER * kit().slow());
  };
  const unpick = (herb: string): void => {
    if (leaving().has(herb)) return;
    setLeaving((s) => new Set([...s, herb]));
    kit().log(`unpick · ${herb} · the chip shrinks and fades`);
    window.setTimeout(() => {
      setPicked((all) => all.filter((h) => h !== herb));
      setLeaving((s) => new Set([...s].filter((h) => h !== herb)));
    }, CHIP_OUT * kit().slow());
  };
  const toggle = (herb: string, how: string): void => {
    if (picked().includes(herb)) {
      unpick(herb);
      return;
    }
    setPicked((all) => [...all, herb]);
    kit().log(`pick · ${herb} · ${how} · a chip grows in`);
  };

  const choose = createCombobox(() => ({
    items: rows,
    open: open(),
    onPick: (i, how) => {
      const herb = rows()[i]?.dataset.option;
      if (herb) toggle(herb, how === 'keyboard' ? 'Enter' : 'click');
    },
    onHighlight: (i) => {
      const herb = rows()[i]?.dataset.option;
      if (herb) kit().log(`highlight · ${herb}`, false, 'highlight');
    },
  }));
  const search = createSearchField(() => ({
    onSearch: (q) => {
      setQuery(q);
      setOpen(true);
      // Solid draws the rows that match before the first is highlighted.
      queueMicrotask(() => {
        choose.highlight(q === '' ? -1 : 0);
      });
      kit().log(q === '' ? 'cleared' : `filter · “${q}”`, false, q === '' ? 'cleared' : 'filter');
      say();
    },
    onEscape: () => {
      setOpen(false);
      choose.highlight(-1);
      kit().log('Esc · empty, so the list closes', true);
    },
  }));
  const chevron = createPressable(() => ({
    onPress: () => {
      setOpen(!open());
      field?.focus({ preventScroll: true });
    },
  }));

  return (
    <div class={styles.comboArea} data-small={props.small ? '' : undefined}>
      <div class={styles.comboColumn}>
        <div class={styles.field}>
          <input
            ref={(el) => {
              field = el;
              choose.input(el);
              search.ref(el);
            }}
            class={styles.input}
            aria-label="Herbs"
            placeholder="Find a herb"
            autocomplete="off"
            spellcheck="false"
            data-subject=""
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          />
          <span ref={chevron} class={styles.chevronButton} aria-hidden="true" data-open={open() ? '' : undefined}>
            <ChevronDownIcon />
          </span>
        </div>
        <div
          ref={(el) => {
            list = el;
            choose.list(el);
          }}
          class={styles.list}
          aria-label="Herbs"
          aria-multiselectable="true"
          data-open={open() ? '' : undefined}
        >
          <For each={HERBS}>
            {(herb) => {
              const parts = () => matchParts(herb, query());
              return (
                <div class={styles.optionWrap} data-out={parts() ? undefined : ''}>
                  <div
                    class={styles.option}
                    data-option={herb}
                    data-out={parts() ? undefined : ''}
                    data-picked={picked().includes(herb) && !leaving().has(herb) ? '' : undefined}
                  >
                    <span>
                      {parts()?.[0] ?? herb}
                      <b>{parts()?.[1] ?? ''}</b>
                      {parts()?.[2] ?? ''}
                    </span>
                    <CheckIcon class={styles.check} />
                  </div>
                </div>
              );
            }}
          </For>
          <Show when={shown().length === 0}>
            <p class={styles.none}>No herb has “{query()}”</p>
          </Show>
        </div>
      </div>
      <p class={styles.note}>type filters · ↓ walks · Enter picks · the field keeps focus</p>
      <div class={styles.picked}>
        <span class={styles.pickedTitle}>Picked</span>
        <For each={picked()}>
          {(herb, i) => (
            <button
              ref={createPressable(() => ({
                onPress: () => {
                  unpick(herb);
                },
              }))}
              class={styles.chip}
              type="button"
              aria-label={`Remove ${herb}`}
              data-solid={i() === 0 ? '' : undefined}
              data-leaving={leaving().has(herb) ? '' : undefined}
            >
              {herb} <span aria-hidden="true">×</span>
            </button>
          )}
        </For>
      </div>
    </div>
  );
}
