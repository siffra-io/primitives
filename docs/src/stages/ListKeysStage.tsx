/**
 * List keys' stage: a list and a grid side by side. Arrows follow the layout, Home and End jump,
 * typing finds, disabled items are skipped. The list's items take focus (roving); the grid keeps focus on
 * itself and names its active month (virtual). One highlight glides 80 ms; past an end it fades out and in;
 * with nowhere to go it bumps. Typed letters show in a chip and clear after a second.
 */
import { For, Show, createSignal, onCleanup, untrack } from 'solid-js';
import { createListFocus } from '@siffralabs/primitives/solid';
import type { ListMove } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './list-keys.module.css';

const FRUIT = ['Apple', 'Banana', 'Blueberry', 'Cherry', 'Damson', 'Elderberry', 'Fig', 'Grape'];
const FRUIT_OFF = new Set(['Cherry']);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_OFF = new Set(['Jun', 'Jul']);
/** How long the typed letters stay up: the primitive's own default. */
const TYPED_FOR = 1000;
/** How long a bump shows, before slow motion. */
const BUMP_FOR = 160;

/** One pane: its items, a highlight that follows the active one, and the typed chip. */
function Pane(props: {
  kit: StageKit;
  name: string;
  items: readonly string[];
  off: ReadonlySet<string>;
  grid?: boolean;
  subject?: boolean;
}) {
  const kit = untrack(() => props.kit);
  let light: HTMLElement | undefined;
  const els: HTMLElement[] = [];
  const [typed, setTyped] = createSignal('');
  let clearing = 0;
  let bumping = 0;
  onCleanup(() => {
    clearTimeout(clearing);
    clearTimeout(bumping);
  });

  /** Moves the highlight onto `index`: a glide, or out and in again after a wrap. */
  const glide = (index: number, wrapped: boolean): void => {
    const el = els[index];
    if (!light || !el) return;
    // A wrap jumps (no glide) and fades in again; every other move glides.
    light.removeAttribute('data-wrapped');
    if (wrapped) light.getBoundingClientRect(); // restarts the fade
    light.toggleAttribute('data-wrapped', wrapped);
    light.style.transform = `translate(${String(el.offsetLeft)}px, ${String(el.offsetTop)}px)`;
    light.style.width = `${String(el.offsetWidth)}px`;
    light.style.height = `${String(el.offsetHeight)}px`;
    light.toggleAttribute('data-on', true);
  };

  const said = (index: number, move: ListMove | null): void => {
    const name = props.items[index] ?? '';
    glide(index, move?.wrapped ?? false);
    if (!move) {
      kit.log(`press · ${name}`, false, 'press ·');
      return;
    }
    if (move.key === 'type') {
      setTyped(move.typed);
      clearTimeout(clearing);
      clearing = window.setTimeout(() => {
        setTyped('');
      }, TYPED_FOR);
      kit.log(`type · “${move.typed}” → ${name}`);
    } else if (move.wrapped) kit.log(`wrap · round to ${name}`);
    else if (move.skipped > 0) kit.log(`skip · hopped over ${String(move.skipped)} disabled`, false);
    else kit.log(`${move.key} · ${name}`, false, `${move.key} ·`);
  };

  const blocked = (move: ListMove): void => {
    if (move.key === 'type') {
      setTyped(move.typed);
      clearTimeout(clearing);
      clearing = window.setTimeout(() => {
        setTyped('');
      }, TYPED_FOR);
      kit.log(`type · nothing starts “${move.typed}”`, true);
    } else
      kit.log(
        `${move.key} · nothing further${props.grid && (move.key === 'next' || move.key === 'previous') ? ' in this row' : ''}`,
        true,
      );
    const el = light;
    if (!el) return;
    // The highlight nudges the way it was going, and comes back.
    const way: Record<string, string> = {
      next: props.grid ? 'right' : 'down',
      previous: props.grid ? 'left' : 'up',
      up: 'up',
      down: 'down',
    };
    el.removeAttribute('data-bump');
    el.getBoundingClientRect(); // restarts the bump
    el.setAttribute('data-bump', way[move.key] ?? 'down');
    clearTimeout(bumping);
    bumping = window.setTimeout(() => {
      el.removeAttribute('data-bump');
    }, BUMP_FOR * kit.slow());
  };

  const keys = createListFocus(() => ({
    items: () => els,
    focus: props.grid ? 'virtual' : 'roving',
    layout: props.grid ? 'grid' : 'vertical',
    columns: 4,
    wrap: true,
    onMove: said,
    onBlocked: blocked,
  }));

  return (
    <div class={styles.pane}>
      <span class={styles.paneName}>
        {props.name} <em>{props.grid ? 'virtual focus' : 'roving focus'}</em>
      </span>
      <div
        ref={(el) => {
          keys.ref(el);
        }}
        class={props.grid ? styles.grid : styles.list}
        role={props.grid ? 'grid' : 'listbox'}
        aria-label={props.name}
        tabindex={props.grid ? 0 : undefined}
        onFocus={() => {
          if (props.grid && keys.active() < 0) keys.set(0);
        }}
      >
        <span ref={(el) => (light = el)} class={styles.light} aria-hidden="true" />
        <For each={props.items}>
          {(item, i) => (
            <span
              ref={(el) => (els[props.items.indexOf(item)] = el)}
              id={`${props.name}-${item}`}
              class={styles.item}
              role={props.grid ? 'gridcell' : 'option'}
              aria-disabled={props.off.has(item) ? 'true' : undefined}
              aria-selected={keys.active() === i() ? 'true' : 'false'}
              data-subject={props.subject && i() === 1 ? '' : undefined}
              onClick={() => {
                // The list's items take focus themselves; a month is made active on its grid.
                if (props.grid && !props.off.has(item)) keys.set(i());
              }}
            >
              {item}
              <Show when={props.off.has(item)}>
                <i> (disabled)</i>
              </Show>
            </span>
          )}
        </For>
        <Show when={typed()}>
          <span class={styles.typed}>{typed()}</span>
        </Show>
      </div>
    </div>
  );
}

export function ListKeysStage(props: { kit: StageKit }) {
  return (
    <div class={styles.stage}>
      <Pane kit={props.kit} name="Fruit" items={FRUIT} off={FRUIT_OFF} subject />
      <Pane kit={props.kit} name="Months" items={MONTHS} off={MONTHS_OFF} grid />
    </div>
  );
}
