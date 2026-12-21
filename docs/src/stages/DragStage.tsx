/**
 * Drag's stage: four cards on a desk and a slot. Pick one up: it lifts and tilts toward
 * travel. Esc: it springs home. Drop near the slot: it snaps in. Flick: it slides and settles. Tab to a card
 * and the arrows nudge it (the demo's keys; Drag itself owns the pointer).
 */
import { For, onCleanup, untrack } from 'solid-js';
import { createDraggable } from '@siffralabs/primitives/solid';
import type { StageKit } from '../site/Stage.tsx';
import { decay, spring, velocity } from '../site/motion.ts';
import styles from './stages.module.css';

const CARD = { width: 240, height: 160 };
const SLOT = { x: 160, y: 180 };
const NEAR = 96;
const CARDS = [
  { name: 'Q3 numbers', colour: 'orange', x: 520, y: 140 },
  { name: 'Roadmap', colour: 'blue', x: 880, y: 180 },
  { name: 'Hiring', colour: 'yellow', x: 960, y: 380 },
  { name: 'Launch', colour: 'green', x: 560, y: 360 },
] as const;

export function DragStage(props: { kit: StageKit; threshold?: number }) {
  const kit = untrack(() => props.kit);
  const els: HTMLElement[] = [];
  const at: { x: number; y: number }[] = CARDS.map(({ x, y }) => ({ x, y }));
  let slot: HTMLElement | undefined;
  let area: HTMLElement | undefined;
  let held: { index: number; from: { x: number; y: number } } | null = null;
  let stop: () => void = () => undefined;
  const speed = velocity();

  const show = (i: number, tilt = 0): void => {
    const el = els[i];
    const p = at[i];
    if (!el || !p) return;
    el.style.setProperty('--x', `${String(p.x)}px`);
    el.style.setProperty('--y', `${String(p.y)}px`);
    el.style.setProperty('--tilt', `${String(tilt)}deg`);
  };
  const glideTo = (i: number, to: { x: number; y: number }, then?: () => void): void => {
    const from = at[i];
    if (!from) return;
    stop = spring(
      from,
      to,
      (p) => {
        at[i] = p;
        show(i);
      },
      kit.slow(),
      then,
    );
  };
  const nearSlot = (i: number): boolean => {
    const p = at[i];
    return p !== undefined && Math.hypot(p.x - SLOT.x, p.y - SLOT.y) < NEAR;
  };
  const inside = (p: { x: number; y: number }): { x: number; y: number } => ({
    x: Math.max(0, Math.min(p.x, (area?.clientWidth ?? 1344) - CARD.width)),
    y: Math.max(0, Math.min(p.y, (area?.clientHeight ?? 600) - CARD.height)),
  });

  const { drag } = createDraggable(() => ({
    threshold: props.threshold ?? 3,
    onStart: () => {
      if (!held) return;
      els[held.index]?.setAttribute('data-lifted', '');
      kit.log('dragStart · captured');
    },
    onMove: (p) => {
      if (!held) return;
      speed.add(p.x, p.y);
      at[held.index] = inside({ x: held.from.x + p.dx, y: held.from.y + p.dy });
      // Tilts toward travel, at most 4°.
      const tilt = Math.max(-4, Math.min(4, speed.read().x * 0.5));
      show(held.index, tilt);
      const over = nearSlot(held.index);
      slot?.toggleAttribute('data-over', over);
      kit.log(`move · x ${String(Math.round(p.dx))} y ${String(Math.round(p.dy))}`, false, 'move');
    },
    onEnd: () => {
      const h = held;
      if (!h) return;
      held = null;
      const el = els[h.index];
      el?.removeAttribute('data-lifted');
      slot?.removeAttribute('data-over');
      if (nearSlot(h.index)) {
        kit.log('drop · snapped into the slot');
        glideTo(h.index, SLOT);
        return;
      }
      const v = speed.read();
      if (Math.hypot(v.x, v.y) > 6) {
        kit.log('drop · tossed, sliding');
        const from = at[h.index] ?? h.from;
        stop = decay(
          from,
          v,
          (p) => {
            at[h.index] = p;
            show(h.index);
          },
          inside,
          kit.slow(),
          () => {
            kit.log('settled · one commit');
          },
        );
        return;
      }
      show(h.index);
      kit.log('drop · one commit');
    },
    onCancel: () => {
      const h = held;
      if (!h) return;
      held = null;
      els[h.index]?.removeAttribute('data-lifted');
      slot?.removeAttribute('data-over');
      kit.log('Escape · cancelled, going home', true);
      glideTo(h.index, h.from);
    },
    onClick: () => {
      held = null;
      kit.log('click · it never travelled');
    },
  }));
  onCleanup(() => {
    stop();
  });

  const press = (event: PointerEvent, i: number): void => {
    if (event.button !== 0) return;
    const el = els[i];
    const from = at[i];
    if (!el || !from) return;
    stop();
    speed.clear();
    held = { index: i, from: { ...from } };
    // The one picked up goes over the others.
    el.style.zIndex = String(Date.now() % 100000);
    kit.log(`pointerdown · waiting for ${String(props.threshold ?? 3)} px`);
    drag.begin(event, el);
  };
  const key = (event: KeyboardEvent, i: number): void => {
    const step = event.shiftKey ? 32 : 8;
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    const p = at[i];
    if (!by || !p) return;
    event.preventDefault();
    at[i] = inside({ x: p.x + (by[0] ?? 0), y: p.y + (by[1] ?? 0) });
    show(i);
    kit.log(`key · ${event.key.replace('Arrow', '').toLowerCase()} ${String(step)} px`, false, 'key');
  };

  return (
    <div ref={(el) => (area = el)} class={styles.desk}>
      <div
        ref={(el) => (slot = el)}
        class={styles.slot}
        style={{ '--x': `${String(SLOT.x)}px`, '--y': `${String(SLOT.y)}px` }}
      />
      <For each={CARDS}>
        {(card, i) => (
          <div
            ref={(el) => {
              const at = CARDS.indexOf(card);
              els[at] = el;
              queueMicrotask(() => {
                show(at);
              });
            }}
            class={styles.card}
            data-colour={card.colour}
            data-subject={i() === 0 ? '' : undefined}
            tabindex="0"
            role="button"
            aria-label={`${card.name}: drag it, or use the arrow keys`}
            onPointerDown={(event) => {
              press(event, i());
            }}
            onKeyDown={(event) => {
              key(event, i());
            }}
          >
            {card.name}
          </div>
        )}
      </For>
    </div>
  );
}
