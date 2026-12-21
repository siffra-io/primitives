/**
 * Toggle's stage: a row of switches with a parent checkbox. Flip the children and the parent
 * goes mixed; flip the parent and they all follow. A disclosure opens and closes a drawer. Switch: the knob
 * slides 160 ms and squashes 10% mid-way; mixed: the dash draws in 120 ms; the drawer opens in 200 ms and closes
 * in 120 ms.
 */
import { For, createSignal, untrack } from 'solid-js';
import { createToggle } from '@siffralabs/primitives/solid';
import { mixedOf } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './toggle.module.css';
import { CheckIcon } from '../site/icons.tsx';

const NAMES = ['Wi-Fi', 'Bluetooth', 'Night mode'];

export function ToggleStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  const [on, setOn] = createSignal([true, false, true]);
  const [open, setOpen] = createSignal(false);
  let drawer: HTMLElement | undefined;
  const all = (): boolean | 'mixed' => mixedOf(on());

  const parent = createToggle(() => ({
    checked: all(),
    onChange: (next, press) => {
      setOn(NAMES.map(() => next));
      kit.log(`all · ${next ? 'on' : 'off'} · by ${press.source}`);
    },
  }));
  const disclosure = createToggle(() => ({
    kind: 'disclosure',
    checked: open(),
    controls: () => drawer,
    onChange: (next) => {
      setOpen(next);
      kit.log(`drawer · ${next ? 'open' : 'closed'}`);
    },
  }));

  return (
    <div class={styles.stage}>
      <div class={styles.column}>
        <button ref={parent} class={styles.check} type="button" data-subject="">
          <span class={styles.box} aria-hidden="true">
            <CheckIcon class={styles.tick} />
            <span class={styles.dash} />
          </span>
          All
        </button>
        <For each={NAMES}>
          {(name, i) => {
            const flip = createToggle(() => ({
              kind: 'switch',
              checked: on()[i()] ?? false,
              onChange: (next, press) => {
                const now = on().map((v, j) => (j === i() ? next : v));
                setOn(now);
                const parentNow = mixedOf(now);
                kit.log(
                  `${name} · ${next ? 'on' : 'off'} · by ${press.source}${parentNow === 'mixed' ? ' · All goes mixed' : ''}`,
                );
              },
            }));
            return (
              <button ref={flip} class={styles.switch} type="button">
                <span class={styles.track} aria-hidden="true">
                  <span class={styles.knob} />
                </span>
                {name}
              </button>
            );
          }}
        </For>
      </div>
      <div class={styles.column}>
        <button ref={disclosure} class={styles.disclosure} type="button">
          Advanced{' '}
          <span class={styles.chevron} aria-hidden="true">
            ›
          </span>
        </button>
        <div ref={(el) => (drawer = el)} class={styles.drawer} aria-hidden={open() ? undefined : 'true'}>
          <p>Proxy · automatic</p>
          <p>DNS · 1.1.1.1</p>
          <p>Private address · on</p>
        </div>
      </div>
    </div>
  );
}
