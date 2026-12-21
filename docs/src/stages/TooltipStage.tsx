/**
 * Tooltip's stage: a row of icon buttons on black, one disabled. Hover waits 500 ms, then the tip
 * fades in and rises 4 px (120 ms); moving to the next button swaps it at once; a press or Escape hides it
 * (80 ms). The disabled button still gets its tip.
 */
import { For, untrack } from 'solid-js';
import { createPressable, createTooltip } from '@siffralabs/primitives/solid';
import type { StageKit } from '../site/Stage.tsx';
import styles from './tooltip.module.css';

const BUTTONS = [
  { name: 'Copy link', icon: 'M6 10l4-4M7 4.5l1-1a2.8 2.8 0 014 4l-1 1M9 11.5l-1 1a2.8 2.8 0 01-4-4l1-1' },
  { name: 'Share', icon: 'M8 2v8M5 5l3-3 3 3M3 9v4h10V9' },
  { name: 'Download', icon: 'M8 2v8M5 7l3 3 3-3M3 13h10' },
  { name: 'Delete (you can’t now)', icon: 'M3 4h10M6 4V2.5h4V4M4.5 4l.5 9h6l.5-9', disabled: true },
];

export function TooltipStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  return (
    <div class={styles.stage}>
      <div class={styles.row}>
        <For each={BUTTONS}>
          {(b) => {
            let tip: HTMLElement | undefined;
            const press = createPressable(() => ({
              disabled: b.disabled,
              onPress: (p) => {
                kit.log(`${b.name} · pressed by ${p.source} · tip hides`);
              },
            }));
            const tooltip = createTooltip(() => ({
              tip: () => tip,
              delay: 500 * kit.slow(),
              warm: 800 * kit.slow(),
              onShow: () => {
                // Read after the call: the primitive marks an instant swap as it shows.
                queueMicrotask(() => {
                  kit.log(
                    `${b.name} · ${tip?.hasAttribute('data-instant') ? 'swaps in at once' : 'shows after 500 ms'}`,
                  );
                });
              },
              onHide: () => {
                kit.log(`${b.name} · hides`, false, `${b.name} · hides`);
              },
            }));
            return (
              <span class={styles.slot}>
                <button
                  ref={(el) => {
                    press(el);
                    tooltip(el);
                  }}
                  class={styles.button}
                  type="button"
                  aria-label={b.name}
                  data-subject={b.name === 'Copy link' ? '' : undefined}
                >
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d={b.icon} />
                  </svg>
                </button>
                <span ref={(el) => (tip = el)} class={styles.tip}>
                  {b.name}
                </span>
              </span>
            );
          }}
        </For>
      </div>
    </div>
  );
}
