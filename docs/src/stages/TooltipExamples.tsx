/** The small live examples under Tooltip's stage. */
import { For } from 'solid-js';
import { createPressable, createTooltip } from '@siffralabs/primitives/solid';
import styles from './tooltip-examples.module.css';

/** One tip for a whole toolbar, above it, with the keys. */
export function SharedTip() {
  let tip: HTMLElement | undefined;
  const tools = [
    { mark: 'B', name: 'Bold', keys: 'Ctrl+B' },
    { mark: 'I', name: 'Italic', keys: 'Ctrl+I' },
    { mark: 'U', name: 'Underline', keys: 'Ctrl+U' },
  ];
  return (
    <div class={styles.bar}>
      <For each={tools}>
        {(t) => {
          const press = createPressable();
          const tooltip = createTooltip(() => ({
            tip: () => tip,
            side: 'top',
            describe: false,
            onShow: (shared) => {
              shared.textContent = `${t.name}  ${t.keys}`;
            },
          }));
          return (
            <button
              ref={(el) => {
                press(el);
                tooltip(el);
              }}
              class={styles.mark}
              type="button"
              aria-label={t.name}
            >
              {t.mark}
            </button>
          );
        }}
      </For>
      <span ref={(el) => (tip = el)} class={styles.tip} aria-hidden="true" />
    </div>
  );
}

/** A tip that adds to the name: read out as the control's description. */
export function Described() {
  let tip: HTMLElement | undefined;
  const tooltip = createTooltip(() => ({ tip: () => tip, side: 'right' }));
  return (
    <span class={styles.help}>
      Rate
      <button ref={tooltip} class={styles.q} type="button" aria-label="About the rate">
        ?
      </button>
      <span ref={(el) => (tip = el)} class={styles.tip}>
        Yearly, before tax
      </span>
    </span>
  );
}
