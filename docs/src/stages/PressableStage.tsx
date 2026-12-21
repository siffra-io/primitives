/**
 * Pressable's stage: a big pill to hold. Slide off: it lets go and sinks back. Slide back on: it
 * presses again. Release: three dots of confetti pop from the pointer. Space and Enter press it the same way.
 */
import { untrack } from 'solid-js';
import { createPressable } from '@siffralabs/primitives/solid';
import type { StageKit } from '../site/Stage.tsx';
import styles from './stages.module.css';

const DOTS = [-60, 0, 60];

export function PressableStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  let pill: HTMLElement | undefined;
  let holding = false;
  let at = { x: 0, y: 0 };

  /** Three dots fly 24 px out from where it was let go, and fade (240 ms, exit). */
  const confetti = (): void => {
    if (!pill) return;
    const box = pill.getBoundingClientRect();
    for (const turn of DOTS) {
      const dot = document.createElement('span');
      dot.className = styles.dot ?? '';
      dot.style.left = `${String(at.x - box.left)}px`;
      dot.style.top = `${String(at.y - box.top)}px`;
      dot.style.setProperty('--turn', `${String(turn - 90)}deg`);
      dot.addEventListener('animationend', () => {
        dot.remove();
      });
      pill.append(dot);
    }
  };

  const ref = createPressable(() => ({
    onHoverChange: (on) => {
      kit.log(on ? 'hover · lifts 4 px' : 'hover out · back', false, 'hover');
    },
    onPressStart: (p) => {
      holding = true;
      kit.log(`press start · ${p.source}`);
    },
    onPressEnd: () => {
      holding = false;
    },
    onPress: (p) => {
      kit.log(`press · by ${p.source}, one press`);
      if (p.source === 'keyboard' && pill) {
        const box = pill.getBoundingClientRect();
        at = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      }
      confetti();
    },
  }));

  return (
    <div class={styles.centre}>
      <button
        ref={(el) => {
          pill = el;
          ref(el);
          // While held, the pressed look going and coming says the pointer slid off and back.
          new MutationObserver(() => {
            if (!holding) return;
            kit.log(
              el.hasAttribute('data-pressed') ? 'slid back on · pressed again' : 'slid off · let go',
              !el.hasAttribute('data-pressed'),
            );
          }).observe(el, { attributes: true, attributeFilter: ['data-pressed'] });
        }}
        class={styles.holdMe}
        type="button"
        data-subject=""
        onPointerUp={(event) => {
          at = { x: event.clientX, y: event.clientY };
        }}
      >
        Hold me
      </button>
    </div>
  );
}
