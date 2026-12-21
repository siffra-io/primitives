/** The small live examples under Announcer's stage. */
import { createSignal } from 'solid-js';
import { createPressable, createSearchField } from '@siffralabs/primitives/solid';
import { announce } from '@siffralabs/primitives';
import styles from './announcer-examples.module.css';

/** A button whose work can't be seen from where focus is: it says so. */
export function CopyLink() {
  const [done, setDone] = createSignal(false);
  const press = createPressable(() => ({
    onPress: () => {
      setDone(true);
      announce('Link copied.');
    },
  }));
  return (
    <button ref={press} class={styles.button} type="button">
      {done() ? 'Copied ✓' : 'Copy link'}
    </button>
  );
}

const FRUIT = ['Apple', 'Apricot', 'Banana', 'Blackberry', 'Cherry', 'Damson', 'Fig', 'Grape'];

/** A count that follows typing: each change is said, and a run of the same count is said once. */
export function ResultCount() {
  const [q, setQ] = createSignal('');
  const count = (query: string): number => FRUIT.filter((f) => f.toLowerCase().includes(query.toLowerCase())).length;
  const field = createSearchField(() => ({
    onSearch: (query) => {
      setQ(query);
      const n = count(query);
      announce(n === 0 ? 'No results.' : `${String(n)} result${n === 1 ? '' : 's'}.`);
    },
  }));
  return (
    <label class={styles.search}>
      <input ref={field.ref} placeholder="Filter fruit" spellcheck="false" />
      <span>{count(q())} shown</span>
    </label>
  );
}
