/** Drag's small examples: a sortable list, a drop target, one axis. */
import { For, createSignal } from 'solid-js';
import { createDraggable } from '@siffralabs/primitives/solid';
import styles from './examples.module.css';

const ROW = 40;

/** Rows that change places as one is dragged up or down. */
export function Sortable() {
  const [order, setOrder] = createSignal(['Revenue', 'Costs', 'Margin', 'Tax']);
  const [lifted, setLifted] = createSignal<{ name: string; dy: number } | null>(null);
  let from = 0;
  let pressed = '';
  const { drag } = createDraggable(() => ({
    axis: 'y',
    onStart: () => setLifted({ name: pressed, dy: 0 }),
    onMove: (p) => {
      const now = lifted();
      if (!now) return;
      const to = Math.max(0, Math.min(order().length - 1, from + Math.round(p.dy / ROW)));
      const at = order().indexOf(now.name);
      if (to !== at) {
        const next = order().filter((n) => n !== now.name);
        next.splice(to, 0, now.name);
        setOrder(next);
      }
      setLifted({ name: now.name, dy: p.dy - (to - from) * ROW });
    },
    onEnd: () => setLifted(null),
    onClick: () => setLifted(null),
    onCancel: () => setLifted(null),
  }));
  return (
    <div class={styles.list}>
      <For each={order()}>
        {(name, i) => (
          <div
            class={styles.row}
            data-lifted={lifted()?.name === name ? '' : undefined}
            style={{ transform: `translateY(${String(lifted()?.name === name ? (lifted()?.dy ?? 0) : 0)}px)` }}
            onPointerDown={(event) => {
              if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
              from = i();
              pressed = name;
              drag.begin(event, event.currentTarget);
            }}
          >
            {name}
          </div>
        )}
      </For>
    </div>
  );
}

/** A chip dropped on the bin is taken; anywhere else it goes back. */
export function DropTarget() {
  const [gone, setGone] = createSignal(0);
  let chip: HTMLElement | undefined;
  let bin: HTMLElement | undefined;
  const over = (x: number, y: number): boolean => {
    const r = bin?.getBoundingClientRect();
    return r !== undefined && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const { ref } = createDraggable(() => ({
    onMove: (p) => {
      if (chip) chip.style.transform = `translate(${String(p.dx)}px, ${String(p.dy)}px)`;
      bin?.toggleAttribute('data-over', over(p.x, p.y));
    },
    onEnd: (p) => {
      if (over(p.x, p.y)) setGone((n) => n + 1);
      if (chip) chip.style.transform = '';
      bin?.removeAttribute('data-over');
    },
    onCancel: () => {
      if (chip) chip.style.transform = '';
      bin?.removeAttribute('data-over');
    },
  }));
  return (
    <div class={styles.drop}>
      <div
        ref={(el) => {
          chip = el;
          ref(el);
        }}
        class={styles.chip}
      >
        Old draft
      </div>
      <div ref={(el) => (bin = el)} class={styles.bin}>
        Bin · {gone()}
      </div>
    </div>
  );
}

/** A handle that only goes sideways. */
export function OneAxis() {
  const [x, setX] = createSignal(0);
  let start = 0;
  const { ref } = createDraggable(() => ({
    axis: 'x',
    threshold: 0,
    onStart: () => {
      start = x();
    },
    onMove: (p) => setX(Math.max(0, Math.min(200, start + p.dx))),
  }));
  return (
    <div class={styles.rail}>
      <div ref={ref} class={styles.knob} style={{ transform: `translateX(${String(x())}px)` }} />
      <span class={styles.readout}>x {Math.round(x())}</span>
    </div>
  );
}
