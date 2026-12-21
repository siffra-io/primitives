/** The small live examples under Value range's stage. */
import { createSignal } from 'solid-js';
import { createPressable, createValueRange } from '@siffralabs/primitives/solid';
import { stepValue } from '@siffralabs/primitives';
import styles from './value-range-examples.module.css';

/** A stepper: two buttons and the keys, through the same stepping, its ends greyed. */
export function Stepper() {
  const bounds = { min: 0, max: 6 };
  const [n, setN] = createSignal(2);
  const by = (key: string): void => {
    setN(stepValue(n(), key, false, bounds) ?? n());
  };
  return (
    <div
      class={styles.stepper}
      role="spinbutton"
      tabindex="0"
      aria-label="Decimals"
      aria-valuemin={bounds.min}
      aria-valuemax={bounds.max}
      aria-valuenow={n()}
      onKeyDown={(event) => {
        const next = stepValue(n(), event.key, event.shiftKey, bounds);
        if (next === null) return;
        event.preventDefault();
        setN(next);
      }}
    >
      <button
        ref={createPressable(() => ({
          keepFocus: true,
          onPress: () => {
            by('ArrowDown');
          },
        }))}
        type="button"
        tabindex="-1"
        aria-label="Fewer"
        disabled={n() === bounds.min}
      >
        −
      </button>
      <span>Decimals {n()}</span>
      <button
        ref={createPressable(() => ({
          keepFocus: true,
          onPress: () => {
            by('ArrowUp');
          },
        }))}
        type="button"
        tabindex="-1"
        aria-label="More"
        disabled={n() === bounds.max}
      >
        +
      </button>
    </div>
  );
}

/** Upright: up is more. */
export function Vertical() {
  const [n, setN] = createSignal(40);
  const range = createValueRange(() => ({
    min: 0,
    max: 100,
    defaultValue: 40,
    orientation: 'vertical',
    onInput: setN,
  }));
  return (
    <div class={styles.upright}>
      <div ref={range.track} class={styles.column}>
        <span class={styles.level} />
        <span ref={range.knob} class={styles.dot} aria-label="Level" />
      </div>
      <span class={styles.read}>{n()}</span>
    </div>
  );
}

/** Fine steps: 0 to 1 by 0.05, no float dust. */
export function Fine() {
  const [n, setN] = createSignal(0.35);
  const range = createValueRange(() => ({
    min: 0,
    max: 1,
    step: 0.05,
    defaultValue: 0.35,
    valueText: (v) => `${String(Math.round(v * 100))}%`,
    onInput: setN,
  }));
  return (
    <div class={styles.fine}>
      <div ref={range.track} class={styles.line}>
        <span class={styles.level} />
        <span ref={range.knob} class={styles.dot} aria-label="Opacity" />
      </div>
      <span class={styles.read} style={{ opacity: String(0.2 + n() * 0.8) }}>
        {n().toFixed(2)}
      </span>
    </div>
  );
}
