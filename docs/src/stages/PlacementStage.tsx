/**
 * Placement's stage: a button you drag around a small frame, its popover following. Near an edge
 * the popover flips side and shifts to stay in; a faint outline shows where it wanted to be. Scroll the frame:
 * the popover stays pinned to its button.
 */
import { createSignal, onCleanup, untrack } from 'solid-js';
import { createDraggable } from '@siffralabs/primitives/solid';
import { place, type Side } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './stages.module.css';

const POP = { width: 240, height: 96 };
const ASK: { side: Side; offset: number; align: 'center' } = { side: 'top', offset: 16, align: 'center' };

export function PlacementStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  const [at, setAt] = createSignal({ x: 560, y: 420 });
  let frame: HTMLElement | undefined;
  let button: HTMLElement | undefined;
  let pop: HTMLElement | undefined;
  let ghost: HTMLElement | undefined;
  let arrow: HTMLElement | undefined;
  let last = { side: '', shifted: false };
  let from = { x: 0, y: 0 };

  /** Places the popover from where the button is on screen now, inside the frame's visible box. */
  const follow = (): void => {
    if (!frame || !button || !pop || !ghost || !arrow) return;
    const f = frame.getBoundingClientRect();
    const bounds = { left: f.left, top: f.top, width: f.width, height: f.height };
    const b = button.getBoundingClientRect();
    const anchor = { left: b.left, top: b.top, width: b.width, height: b.height };
    const got = place(anchor, POP, { ...ASK, bounds });
    const wanted = place(anchor, POP, { ...ASK, bounds, flip: false, shift: false });
    pop.style.transform = `translate(${String(got.x)}px, ${String(got.y)}px)`;
    pop.dataset.side = got.side;
    // The arrow stays on the button while the popover shifts along its edge.
    const middle = Math.max(16, Math.min(POP.width - 16, b.left + b.width / 2 - got.x));
    arrow.style.setProperty('--arrow', `${String(middle)}px`);
    const flipped = got.side !== ASK.side;
    ghost.style.transform = `translate(${String(wanted.x)}px, ${String(wanted.y)}px)`;
    ghost.toggleAttribute('data-on', flipped);
    const shifted = Math.abs(got.x - wanted.x) > 0.5 && !flipped;
    if (got.side !== last.side)
      kit.log(flipped ? `flip · no room on top, went ${got.side}` : `side · ${got.side}`, flipped);
    else if (shifted !== last.shifted && shifted) kit.log('shift · slid along the edge to stay in');
    last = { side: got.side, shifted };
  };

  const { ref } = createDraggable(() => ({
    threshold: 0,
    scroll: () => frame,
    onStart: () => {
      from = at();
      kit.log('drag · the button');
    },
    onMove: (p) => {
      setAt({
        x: Math.max(0, Math.min(1320, from.x + p.dx + p.scrolled.x)),
        y: Math.max(0, Math.min(880, from.y + p.dy + p.scrolled.y)),
      });
      follow();
    },
  }));

  const again = (): void => {
    requestAnimationFrame(follow);
  };
  addEventListener('resize', again);
  addEventListener('scroll', again, true);
  onCleanup(() => {
    removeEventListener('resize', again);
    removeEventListener('scroll', again, true);
  });

  return (
    <div class={styles.centre}>
      <div
        ref={(el) => {
          frame = el;
          requestAnimationFrame(() => {
            el.scrollTo(320, 240);
            follow();
          });
        }}
        class={styles.frame}
      >
        <div class={styles.world}>
          <div
            ref={(el) => {
              button = el;
              ref(el);
            }}
            class={styles.anchorPill}
            data-subject=""
            style={{ transform: `translate(${String(at().x)}px, ${String(at().y)}px)` }}
          >
            Drag me
          </div>
        </div>
      </div>
      <div ref={(el) => (ghost = el)} class={styles.ghost} aria-hidden="true" />
      <div ref={(el) => (pop = el)} class={styles.pop} role="tooltip">
        <span ref={(el) => (arrow = el)} class={styles.arrow} />
        <strong>Popover</strong>
        <span class={styles.popHint}>Scroll the frame: I stay on the button.</span>
      </div>
    </div>
  );
}
