/**
 * Value range's stage: a huge number above a track. A press on the track jumps the knob there in
 * 120 ms and it keeps following the pointer (0 ms); the digits roll in 80 ms; a key moves one step in 80 ms.
 * Past an end the knob pulls 4 px and springs back on release. Shift ×10.
 */
import { For, createSignal, untrack } from 'solid-js';
import { createValueRange } from '@siffralabs/primitives/solid';
import type { StageKit } from '../site/Stage.tsx';
import styles from './value-range.module.css';

export function ValueRangeStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  const [value, setValue] = createSignal(64);
  /** How the new digits come in: rolling up or down, or simply there. */
  const [roll, setRoll] = createSignal<'up' | 'down' | null>(null);
  let track: HTMLElement | undefined;
  let first = false;
  let rolledAt = -Infinity;
  /**
   * Shows `n`. The digits roll only for a step or a jump, and only once the last roll is over: while the knob
   * follows the pointer, or keys repeat faster than a roll, they simply change, so a roll is never cut off.
   */
  const show = (n: number, follows = false): void => {
    if (n === value()) return;
    const now = performance.now();
    const may = !follows && now - rolledAt >= 80 * kit.slow();
    if (may) rolledAt = now;
    setRoll(may ? (n > value() ? 'up' : 'down') : null);
    setValue(n);
  };
  const range = createValueRange(() => ({
    min: 0,
    max: 100,
    defaultValue: 64,
    valueText: (n) => `${String(n)} of 100`,
    onInput: (n, move) => {
      if (track) {
        // The first value of a drag is the jump (it glides); after that the knob follows (no glide); keys step.
        track.dataset.move = move.source === 'keyboard' ? 'key' : first ? 'jump' : 'follow';
      }
      if (move.source === 'pointer' && first) kit.log(`jump · ${String(n)}`);
      else if (move.over !== 0) kit.log(`pull · ${move.over.toFixed(1)} px past the end`, false, 'pull');
      else if (move.source === 'pointer') kit.log(`drag · ${String(n)}`, false, 'drag');
      show(n, move.source === 'pointer' && !first);
      first = false;
    },
    onChange: (n) => {
      if (track) delete track.dataset.move;
      kit.log(`kept · ${String(n)}`);
    },
    onCancel: (n) => {
      if (track) delete track.dataset.move;
      show(n);
      kit.log(`Esc · back to ${String(n)}`, true);
    },
  }));
  return (
    <div class={styles.stage}>
      <div class={styles.number} aria-hidden="true">
        <For each={[value()]}>
          {(n) => (
            <span class={styles.digits} data-roll={roll() ?? undefined}>
              {n}
            </span>
          )}
        </For>
      </div>
      <div
        ref={(el) => {
          track = el;
          // Before the primitive hears the press: its first value is the jump.
          el.addEventListener('pointerdown', () => (first = true), { capture: true });
          range.track(el);
        }}
        class={styles.track}
      >
        <span class={styles.fill} />
        <span class={styles.slide}>
          <span ref={range.knob} class={styles.knob} aria-label="Volume" data-subject="" />
        </span>
      </div>
    </div>
  );
}
