/**
 * Layer's stage: open a card, then a card from it, then a third. A press outside closes only
 * the top one; Esc closes one at a time; focus walks back to each opener. Tab stays inside the top card.
 */
import { For, Show, createSignal, untrack } from 'solid-js';
import { createLayer, createPressable } from '@siffralabs/primitives/solid';
import type { StageKit } from '../site/Stage.tsx';
import styles from './stages.module.css';

const CARDS = [
  { name: 'Share', colour: 'white', x: 400, y: 120 },
  { name: 'People', colour: 'paper', x: 520, y: 200 },
  { name: 'Remove Ada?', colour: 'ink', x: 640, y: 280 },
] as const;

export function LayerStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  /** How many cards are open, and which one is fading out. */
  const [open, setOpen] = createSignal(0);
  const [closing, setClosing] = createSignal<number | null>(null);
  const cards: (HTMLElement | undefined)[] = [];
  const openers: (HTMLElement | undefined)[] = [];

  const close = (level: number, why: string, warn = false): void => {
    if (open() !== level + 1) return;
    kit.log(`${CARDS[level]?.name ?? ''} · ${why}`, warn);
    setClosing(level);
    // Close: 80 ms fade and scale .98 (exit), then it goes and focus walks back to its opener.
    setTimeout(() => {
      setClosing(null);
      setOpen(level);
      kit.log(`focus → ${level === 0 ? 'Open' : `${CARDS[level - 1]?.name ?? ''}'s button`}`);
    }, 80 * kit.slow());
  };

  for (const [level] of CARDS.entries()) {
    createLayer(() => ({
      open: open() > level,
      inside: () => [cards[level]],
      origin: openers[level] ?? null,
      trapFocus: true,
      onDismiss: (reason) => {
        close(level, reason === 'escape' ? 'Escape' : 'a press outside', true);
      },
    }));
  }

  const opening = (level: number) =>
    createPressable(() => ({
      onPress: () => {
        if (open() !== level) return;
        setOpen(level + 1);
        kit.log(`open · ${CARDS[level]?.name ?? ''}`);
        queueMicrotask(() => cards[level]?.querySelector<HTMLElement>('button, input')?.focus());
      },
    }));
  const firstRef = opening(0);
  const nextRefs = CARDS.map((_, level) => opening(level + 1));
  const doneRef = createPressable(() => ({
    onPress: () => {
      close(CARDS.length - 1, 'Remove');
    },
  }));

  return (
    <div class={styles.layers}>
      <button
        ref={(el) => {
          openers[0] = el;
          firstRef(el);
        }}
        class={styles.opener}
        type="button"
        data-subject=""
        aria-expanded={open() > 0 ? 'true' : 'false'}
      >
        Open
      </button>
      <For each={CARDS}>
        {(card, level) => (
          <Show when={open() > level()}>
            <div
              ref={(el) => (cards[CARDS.indexOf(card)] = el)}
              class={styles.layerCard}
              data-colour={card.colour}
              data-below={open() > level() + 1 ? '' : undefined}
              data-closing={closing() === level() ? '' : undefined}
              role="dialog"
              aria-label={card.name}
              style={{ '--x': `${String(card.x)}px`, '--y': `${String(card.y)}px` }}
            >
              <p class={styles.layerName}>{card.name}</p>
              <Show
                when={level() < CARDS.length - 1}
                fallback={
                  <button ref={doneRef} class={styles.opener} type="button">
                    Remove
                  </button>
                }
              >
                <input class={styles.layerField} aria-label={`${card.name} note`} placeholder="A note…" />
                <button
                  ref={(el) => {
                    // Its place from the card itself: a ref callback reads no signal.
                    const at = CARDS.indexOf(card);
                    openers[at + 1] = el;
                    nextRefs[at]?.(el);
                  }}
                  class={styles.opener}
                  type="button"
                  aria-expanded={open() > level() + 1 ? 'true' : 'false'}
                >
                  Open {CARDS[level() + 1]?.name}
                </button>
              </Show>
            </div>
          </Show>
        )}
      </For>
    </div>
  );
}
