/**
 * The toy box: twelve cards, each a primitive, live: small but real.
 */
import { For, Show, createSignal, onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  createCanvasPress,
  createDraggable,
  createLayer,
  createListFocus,
  createPressable,
  createSearchField,
  createToggle,
  createTooltip,
  createValueRange,
} from '@siffralabs/primitives/solid';
import { announce, matchParts, onAnnounce, place } from '@siffralabs/primitives';
import { PRIMITIVES, nn } from '../site/site.ts';
import { spring } from '../site/motion.ts';
import { TextEditToy } from '../stages/TextEditStage.tsx';
import styles from './landing.module.css';

/** Each card's tilt at rest, as drawn. */
const TILT = [-1, 0.5, 1.5, -0.5, 1, -1.5, 0.5, -1, 1, -0.5, 1.5, -1];

function PressToy() {
  const ref = createPressable();
  return (
    <button ref={ref} class={styles.holdMe} type="button">
      Hold me
    </button>
  );
}

function CanvasToy() {
  const [picked, setPicked] = createSignal<ReadonlySet<number>>(new Set([5, 6, 9, 10]));
  let anchor = 5;
  const canvas = createCanvasPress();
  const cell = canvas.target({
    focus: 'take',
    press: (p) => {
      const at = Number(p.target.dataset['cell']);
      const now = new Set<number>();
      if (p.modifiers.extend) {
        const [r0, r1] = [Math.min(anchor >> 2, at >> 2), Math.max(anchor >> 2, at >> 2)];
        const [c0, c1] = [Math.min(anchor % 4, at % 4), Math.max(anchor % 4, at % 4)];
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) now.add(r * 4 + c);
      } else if (p.modifiers.add) {
        for (const i of picked()) now.add(i);
        if (now.has(at)) now.delete(at);
        else now.add(at);
        anchor = at;
      } else {
        now.add(at);
        anchor = at;
      }
      setPicked(now);
    },
  });
  return (
    <div ref={canvas.surface} class={styles.miniGrid} aria-label="Click, Shift-click, Ctrl-click">
      <For each={Array.from({ length: 12 }, (_, i) => i)}>
        {(i) => (
          <div
            ref={cell}
            class={styles.miniCell}
            data-cell={String(i)}
            data-on={picked().has(i) ? '' : undefined}
            tabindex="-1"
          />
        )}
      </For>
    </div>
  );
}

function DragToy() {
  let card: HTMLElement | undefined;
  const home = { x: 120, y: 0 };
  const slot = { x: 30, y: 20 };
  let at = { ...home };
  let from = { ...home };
  const put = (p: { x: number; y: number }): void => {
    at = p;
    if (card) card.style.translate = `${String(p.x)}px ${String(p.y)}px`;
  };
  const { ref } = createDraggable(() => ({
    onStart: () => {
      from = { ...at };
    },
    onMove: (p) => {
      put({ x: from.x + p.dx, y: from.y + p.dy });
    },
    onEnd: () => {
      if (Math.hypot(at.x - slot.x, at.y - slot.y) < 48) spring(at, slot, put);
    },
    onCancel: () => {
      spring(at, from, put);
    },
  }));
  return (
    <div class={styles.dragToy}>
      <div class={styles.dragSlot} />
      <div
        ref={(el) => {
          card = el;
          ref(el);
          put(home);
        }}
        class={styles.dragCard}
        aria-label="Drag me; Esc puts me back"
      />
    </div>
  );
}

function LayerToy() {
  const [open, setOpen] = createSignal(false);
  let top: HTMLElement | undefined;
  createLayer(() => ({ open: open(), inside: () => [top], onDismiss: () => setOpen(false) }));
  const ref = createPressable(() => ({ onPress: () => setOpen(true) }));
  return (
    <div class={styles.layerToy}>
      <button ref={ref} class={styles.layerBack} type="button">
        Open
      </button>
      <Show when={open()}>
        <div ref={(el) => (top = el)} class={styles.layerTop}>
          Esc, or click outside
        </div>
      </Show>
    </div>
  );
}

function PlacementToy() {
  let area: HTMLElement | undefined;
  let bubble: HTMLElement | undefined;
  let pill: HTMLElement | undefined;
  let at = { x: 100, y: 70 };
  let from = at;
  const follow = (): void => {
    if (!area || !bubble || !pill) return;
    pill.style.translate = `${String(at.x)}px ${String(at.y)}px`;
    const got = place(
      { left: at.x, top: at.y, width: 80, height: 32 },
      { width: 140, height: 56 },
      {
        side: 'top',
        align: 'center',
        offset: 8,
        margin: 0,
        bounds: { left: 0, top: 0, width: area.clientWidth, height: area.clientHeight },
      },
    );
    bubble.style.translate = `${String(got.x)}px ${String(got.y)}px`;
    bubble.dataset.side = got.side;
  };
  const { ref } = createDraggable(() => ({
    threshold: 0,
    onStart: () => {
      from = at;
    },
    onMove: (p) => {
      if (!area) return;
      at = {
        x: Math.max(0, Math.min(area.clientWidth - 80, from.x + p.dx)),
        y: Math.max(0, Math.min(area.clientHeight - 32, from.y + p.dy)),
      };
      follow();
    },
  }));
  return (
    <div
      ref={(el) => {
        area = el;
        requestAnimationFrame(follow);
      }}
      class={styles.placeToy}
    >
      <div ref={(el) => (bubble = el)} class={styles.bubble} />
      <div
        ref={(el) => {
          pill = el;
          ref(el);
        }}
        class={styles.placePill}
        aria-label="Drag me to an edge"
      />
    </div>
  );
}

function ListKeysToy() {
  const fruit = ['Apple', 'Banana', 'Cherry', 'Damson'];
  const els: HTMLElement[] = [];
  const keys = createListFocus(() => ({ items: () => els }));
  return (
    <div ref={keys.ref} class={styles.listToy} role="listbox" aria-label="Fruit">
      <For each={fruit}>
        {(name, i) => (
          <span
            ref={(el) => (els[fruit.indexOf(name)] = el)}
            role="option"
            aria-selected={keys.active() === i() ? 'true' : 'false'}
            aria-disabled={name === 'Cherry' ? 'true' : undefined}
            data-on={keys.active() === i() || (keys.active() < 0 && i() === 1) ? '' : undefined}
          >
            {name === 'Cherry' ? 'Cherry (disabled)' : name}
          </span>
        )}
      </For>
    </div>
  );
}

function SearchToy() {
  const words = ['Banana', 'Banner', 'Bilberry', 'Cherry', 'Damson', 'Fig'];
  const [query, setQuery] = createSignal('ban');
  const field = createSearchField(() => ({ onSearch: setQuery }));
  return (
    <div>
      <input ref={field.ref} class={styles.searchToy} value="ban" aria-label="Search" spellcheck="false" />
      <div class={styles.matches}>
        <For each={words.filter((w) => matchParts(w, query()) !== null).slice(0, 2)}>
          {(w) => {
            const parts = () => matchParts(w, query()) ?? [w, '', ''];
            return (
              <span>
                {parts()[0]}
                <b>{parts()[1]}</b>
                {parts()[2]}
              </span>
            );
          }}
        </For>
      </div>
    </div>
  );
}

function ToggleToy() {
  return (
    <button
      ref={createToggle(() => ({ kind: 'switch', defaultChecked: true }))}
      class={styles.toggleToy}
      type="button"
      aria-label="Switch"
    >
      <span />
    </button>
  );
}

function RangeToy() {
  const range = createValueRange(() => ({ min: 0, max: 100, defaultValue: 62 }));
  return (
    <div ref={range.track} class={styles.rangeToy}>
      <span class={styles.rangeFill} />
      <span ref={range.knob} class={styles.rangeKnob} aria-label="Value" />
    </div>
  );
}

function TipToy() {
  let tip: HTMLElement | undefined;
  const tooltip = createTooltip(() => ({ tip: () => tip, place: false }));
  return (
    <div class={styles.tipToy}>
      <span ref={(el) => (tip = el)} class={styles.tipBox}>
        Copy link
      </span>
      <button ref={tooltip} class={styles.tipRing} type="button" aria-label="Copy link" />
    </div>
  );
}

function SaidToy() {
  const [said, setSaid] = createSignal('“3 rows deleted.”');
  const stop = onAnnounce((s) => setSaid(`“${s.text}”`));
  onCleanup(stop);
  const press = createPressable(() => ({
    onPress: () => {
      announce('3 rows deleted.');
    },
  }));
  return (
    <button ref={press} class={styles.saidToy} type="button" aria-label="Say it">
      {said()}
      <br />
      <i>said once.</i>
    </button>
  );
}

const LIVE: Record<string, () => JSX.Element> = {
  pressable: PressToy,
  'canvas-press': CanvasToy,
  drag: DragToy,
  layer: LayerToy,
  placement: PlacementToy,
  'list-keys': ListKeysToy,
  'text-edit': TextEditToy,
  'search-field': SearchToy,
  toggle: ToggleToy,
  'value-range': RangeToy,
  tooltip: TipToy,
  announcer: SaidToy,
};

export function Toys() {
  return (
    <div class={styles.toys}>
      <For each={PRIMITIVES}>
        {(p, i) => (
          <article class={styles.toy} data-colour={p.colour} style={{ '--tilt': `${String(TILT[i()] ?? 0)}deg` }}>
            <span class={styles.toyNumber}>{nn(i() + 1)} · live</span>
            <div class={styles.toyBody}>{LIVE[p.path]?.()}</div>
            <a class={styles.toyName} href={`#/${p.path}`}>
              {p.name} <span class={styles.toyArrow}>→</span>
            </a>
          </article>
        )}
      </For>
    </div>
  );
}
