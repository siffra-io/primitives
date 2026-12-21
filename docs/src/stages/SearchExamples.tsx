/** The small live examples under Search field's stage. */
import { For, Show, createSignal } from 'solid-js';
import { createSearchField } from '@siffralabs/primitives/solid';
import { matchParts } from '@siffralabs/primitives';
import { FRUITS } from './SearchStage.tsx';
import styles from './search-examples.module.css';

/** A clear mark: it empties the field and the caret stays. */
export function ClearMark() {
  const [query, setQuery] = createSignal('');
  let input: HTMLInputElement | undefined;
  const field = createSearchField(() => ({ onSearch: setQuery }));
  return (
    <div class={styles.box}>
      <input
        ref={(el) => {
          input = el;
          field.ref(el);
        }}
        class={styles.field}
        aria-label="Search"
        placeholder="Search"
      />
      <Show when={query() !== ''}>
        <button
          class={styles.clear}
          type="button"
          aria-label="Clear"
          onPointerDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            field.clear();
            input?.focus();
          }}
        >
          ×
        </button>
      </Show>
    </div>
  );
}

/** A filter that clears and leaves on one Escape (escape: 'clear'), its matches bold. */
export function FilterAndLeave() {
  const [query, setQuery] = createSignal('');
  const field = createSearchField(() => ({
    onSearch: setQuery,
    escape: 'clear',
    onEscape: () => {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    },
  }));
  const shown = (): string[] => FRUITS.filter((f) => matchParts(f, query()) !== null).slice(0, 4);
  return (
    <div class={styles.stack}>
      <input ref={field.ref} class={styles.field} aria-label="Filter fruits" placeholder="Filter, then Esc" />
      <For each={shown()}>
        {(fruit) => {
          const parts = () => matchParts(fruit, query()) ?? [fruit, '', ''];
          return (
            <span class={styles.line}>
              {parts()[0]}
              <b>{parts()[1]}</b>
              {parts()[2]}
            </span>
          );
        }}
      </For>
    </div>
  );
}

/** Typing in Japanese: nothing is searched while the word is being composed, only once it is chosen. */
export function Composing() {
  const [said, setSaid] = createSignal<string[]>([]);
  const field = createSearchField(() => ({ onSearch: (q) => setSaid((all) => [...all, q].slice(-3)) }));
  return (
    <div class={styles.stack}>
      <input ref={field.ref} class={styles.field} aria-label="Search" placeholder="Try an IME" lang="ja" />
      <span class={styles.small}>
        searched:{' '}
        {said()
          .map((q) => `“${q}”`)
          .join(' · ') || 'nothing yet'}
      </span>
    </div>
  );
}
