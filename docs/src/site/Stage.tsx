/**
 * The stage every primitive's page opens with: the demo, full width, with a "Try" line, an
 * event log of what the primitive just did (newest last, 4 lines), input modes with Slow motion ×4 and Reset,
 * and state chips that light up live with the attribute. Tapping a chip forces that state on the demo's
 * subject (the element marked `data-subject`), so its look can be seen without holding it.
 */
import { For, createSignal, onCleanup, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { createPressable } from '@siffralabs/primitives/solid';
import styles from './site.module.css';

export type Mode = 'Mouse' | 'Touch' | 'Keyboard';
const MODES: readonly string[] = ['Mouse', 'Touch', 'Keyboard'];

export interface StageKit {
  /**
   * Adds a line to the event log. `warn` lines are orange (a cancel, a refusal). A line that starts like the
   * last one with `same` replaces it (moves would fill the log).
   */
  log: (line: string, warn?: boolean, same?: string) => void;
  /** 4 in slow motion, else 1: multiply every duration the demo times itself. */
  slow: () => number;
}

interface Line {
  readonly id: number;
  readonly text: string;
  readonly warn: boolean;
}

export function Stage(props: {
  /** The Try line for each input mode (the modes default to Mouse, Touch and Keyboard). */
  try: Record<string, string>;
  /** Other input modes than the default (Text edit: Mouse, Keyboard, IME). */
  modes?: readonly string[];
  states: readonly string[];
  colour?: string;
  demo: (kit: StageKit) => JSX.Element;
}) {
  const [mode, setMode] = createSignal<string>(untrack(() => props.modes?.[0] ?? 'Mouse'));
  const [slow, setSlow] = createSignal(1);
  const [round, setRound] = createSignal(0);
  const [lines, setLines] = createSignal<readonly Line[]>([]);
  const [on, setOn] = createSignal<ReadonlySet<string>>(new Set());
  const [forced, setForced] = createSignal<string | null>(null);
  let area: HTMLElement | undefined;
  let next = 0;

  const kit: StageKit = {
    log: (text, warn = false, same) => {
      setLines((all) => {
        const last = all[all.length - 1];
        const kept = same !== undefined && last?.text.startsWith(same) ? all.slice(0, -1) : all;
        return [...kept, { id: next++, text, warn }].slice(-4);
      });
    },
    slow,
  };

  /** Which of the states some live element of the demo carries now (a specimen's held state is not live). */
  const read = (): void => {
    if (!area) return;
    const now = new Set(props.states.filter((name) => area?.querySelector(`[${name}]:not([data-specimen] *)`)));
    setOn(now);
  };
  const watch = new MutationObserver(read);
  onCleanup(() => {
    watch.disconnect();
  });

  const force = (name: string): void => {
    const subject = area?.querySelector<HTMLElement>('[data-subject]');
    if (!subject) return;
    const was = forced();
    if (was) subject.removeAttribute(was);
    if (was === name) {
      setForced(null);
      return;
    }
    subject.setAttribute(name, '');
    setForced(name);
  };
  const reset = (): void => {
    setForced(null);
    setLines([]);
    setRound((n) => n + 1);
  };

  const pill = (onPress: () => void) => createPressable(() => ({ onPress }));
  const resetRef = pill(reset);
  const slowRef = pill(() => setSlow((now) => (now === 1 ? 4 : 1)));

  return (
    <section class={styles.stage} data-colour={props.colour} style={{ '--slow': String(slow()) }}>
      <p class={styles.try}>Try: {props.try[mode()]}</p>
      <div
        class={styles.demoArea}
        ref={(el) => {
          area = el;
          watch.observe(el, { attributes: true, subtree: true, childList: true });
        }}
      >
        <For each={[round()]}>{() => props.demo(kit)}</For>
      </div>
      <div class={styles.log} aria-live="polite">
        <span class={styles.logTitle}>event log</span>
        <For each={lines()} fallback={<span class={styles.logQuiet}>nothing yet</span>}>
          {(line) => <span data-warn={line.warn ? '' : undefined}>{line.text}</span>}
        </For>
      </div>
      <div class={styles.modes}>
        <For each={props.modes ?? MODES}>
          {(m) => (
            <button
              ref={pill(() => setMode(m))}
              class={styles.pill}
              type="button"
              aria-pressed={mode() === m ? 'true' : 'false'}
            >
              {m}
            </button>
          )}
        </For>
        <button ref={slowRef} class={styles.pill} type="button" aria-pressed={slow() === 4 ? 'true' : 'false'}>
          Slow motion ×4
        </button>
        <button ref={resetRef} class={styles.pill} type="button">
          Reset
        </button>
      </div>
      <div class={styles.chips}>
        <For each={props.states}>
          {(name) => (
            <button
              ref={pill(() => {
                force(name);
              })}
              class={styles.chip}
              type="button"
              aria-pressed={on().has(name) ? 'true' : 'false'}
              title="Tap to force this state"
            >
              {name}
            </button>
          )}
        </For>
      </div>
    </section>
  );
}
