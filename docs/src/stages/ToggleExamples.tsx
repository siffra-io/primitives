/** The small live examples under Toggle's stage. */
import { For, Show, createSignal } from 'solid-js';
import { createToggle } from '@siffralabs/primitives/solid';
import styles from './toggle-examples.module.css';

/** A toggle button: Bold, pressed or not. */
export function ToolbarToggle() {
  const marks = ['B', 'I', 'U'];
  return (
    <div class={styles.row}>
      <For each={marks}>
        {(mark) => (
          <button ref={createToggle(() => ({ kind: 'button' }))} class={styles.mark} type="button" aria-label={mark}>
            {mark}
          </button>
        )}
      </For>
    </div>
  );
}

/** A native checkbox: the same primitive, the browser's own box, mixed included. */
export function NativeCheckbox() {
  const [state, setState] = createSignal<boolean | 'mixed'>('mixed');
  return (
    <label class={styles.native}>
      <input ref={createToggle(() => ({ checked: state(), onChange: setState }))} type="checkbox" />
      Send a copy ({String(state())})
    </label>
  );
}

/** A disclosure that keeps its own state, with a FAQ answer under it. */
export function Faq() {
  let answer: HTMLElement | undefined;
  const [open, setOpen] = createSignal(false);
  return (
    <div class={styles.faq}>
      <button
        ref={createToggle(() => ({ kind: 'disclosure', controls: () => answer, onChange: setOpen }))}
        class={styles.question}
        type="button"
      >
        Is it free? <span aria-hidden="true">{open() ? '−' : '+'}</span>
      </button>
      <div ref={(el) => (answer = el)} class={styles.answer}>
        <Show when={open()}>Yes, the web is.</Show>
      </div>
    </div>
  );
}
