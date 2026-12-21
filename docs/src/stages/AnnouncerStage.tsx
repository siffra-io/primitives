/**
 * Announcer's stage: buttons that do things, and a speech bubble that shows exactly what a screen
 * reader hears, once. Polite ones queue; an assertive one cuts in. The bubble rises 8 px and fades in (120 ms),
 * and fades out (600 ms) 2 s after the last thing said. The same message twice in a row is said once.
 */
import { For, createSignal, onCleanup, untrack } from 'solid-js';
import { createPressable } from '@siffralabs/primitives/solid';
import { announce, announcementsWaiting, onAnnounce, type Politeness } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './announcer.module.css';

const ACTIONS: { label: string; says: string; politeness: Politeness }[] = [
  { label: 'Delete 3 rows', says: '3 rows deleted.', politeness: 'polite' },
  { label: 'Save', says: 'Saved.', politeness: 'polite' },
  { label: 'Fail to save', says: 'Couldn’t save: you’re offline.', politeness: 'assertive' },
];

export function AnnouncerStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  const [said, setSaid] = createSignal<{ text: string; politeness: Politeness; n: number } | null>(null);
  const [waiting, setWaiting] = createSignal(0);
  const [shown, setShown] = createSignal(false);
  let n = 0;
  let out = 0;
  const stop = onAnnounce((s) => {
    setSaid({ ...s, n: ++n });
    setShown(true);
    setWaiting(announcementsWaiting());
    kit.log(`said · ${s.politeness} · “${s.text}”`);
    window.clearTimeout(out);
    out = window.setTimeout(() => setShown(false), 2000 * kit.slow());
  });
  onCleanup(() => {
    stop();
    window.clearTimeout(out);
  });
  return (
    <div class={styles.stage}>
      <div class={styles.buttons}>
        <For each={ACTIONS}>
          {(a) => {
            const press = createPressable(() => ({
              onPress: () => {
                const [before, queued] = [n, announcementsWaiting()];
                announce(a.says, { politeness: a.politeness });
                setWaiting(announcementsWaiting());
                if (announcementsWaiting() > queued) kit.log(`queued · ${String(announcementsWaiting())} waiting`);
                else if (n === before) kit.log(`“${a.says}” twice in a row · said once`, true);
              },
            }));
            return (
              <button
                ref={press}
                class={styles.button}
                type="button"
                data-assertive={a.politeness === 'assertive' ? '' : undefined}
              >
                {a.label}
              </button>
            );
          }}
        </For>
      </div>
      <div class={styles.bubbleArea} aria-hidden="true">
        <For each={said() ? [said()] : []}>
          {(s) => (
            <p
              class={styles.bubble}
              data-shown={shown() ? '' : undefined}
              data-assertive={s?.politeness === 'assertive' ? '' : undefined}
              data-subject=""
            >
              “{s?.text}”
            </p>
          )}
        </For>
        <p class={styles.meta}>
          {said()?.politeness ?? 'polite'} · said once · queue: {waiting()}
        </p>
      </div>
    </div>
  );
}
