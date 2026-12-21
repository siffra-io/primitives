/**
 * Canvas press's stage: a mini grid of cells. A press selects, Shift extends, Ctrl (⌘ on a Mac)
 * adds, a double press opens an editor, a right press opens a menu. The label above names what the press
 * meant, and an open edit is saved before any new press means something.
 */
import { For, Show, createSignal, untrack } from 'solid-js';
import { createCanvasPress, createLayer, createPressable } from '@siffralabs/primitives/solid';
import { placeElement, type CanvasPressEvent } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './stages.module.css';

const COLS = 6;
const ROWS = 4;
const LETTERS = 'ABCDEF';
const nameOf = (i: number): string => `${LETTERS[i % COLS] ?? ''}${String(Math.floor(i / COLS) + 1)}`;
const START = ['Q1', 'Q2', 'Q3', 'Q4', 'Year', 'Goal', '120', '140', '135', '160', '555', '600'];

export function CanvasStage(props: { kit: StageKit }) {
  const kit = untrack(() => props.kit);
  const [values, setValues] = createSignal<readonly string[]>(
    Array.from({ length: COLS * ROWS }, (_, i) => START[i] ?? ''),
  );
  const [picked, setPicked] = createSignal<ReadonlySet<number>>(new Set([0]));
  const [anchor, setAnchor] = createSignal(0);
  const [meant, setMeant] = createSignal({ id: 0, text: 'Press a cell' });
  const [editing, setEditing] = createSignal<number | null>(null);
  const [menu, setMenu] = createSignal<{ x: number; y: number } | null>(null);
  let input: HTMLInputElement | undefined;
  let menuEl: HTMLElement | undefined;

  const say = (text: string, warn = false): void => {
    setMeant((m) => ({ id: m.id + 1, text }));
    kit.log(text, warn);
  };
  const cellOf = (p: CanvasPressEvent): number | null => {
    const at = p.target.dataset['cell'];
    return at === undefined ? null : Number(at);
  };

  const save = (why: string): void => {
    const at = editing();
    if (at === null || !input) return;
    const text = input.value;
    setValues((all) => all.map((v, i) => (i === at ? text : v)));
    setEditing(null);
    say(`saved ${nameOf(at)}${why}`);
  };
  const canvas = createCanvasPress({
    commit: () => {
      save(' first');
    },
  });

  const cell = canvas.target({
    focus: 'take',
    press: (p) => {
      const at = cellOf(p);
      if (at === null) return;
      const now = new Set(picked());
      if (p.modifiers.extend) {
        const [a, b] = [anchor(), at];
        const [r0, r1] = [
          Math.min(Math.floor(a / COLS), Math.floor(b / COLS)),
          Math.max(Math.floor(a / COLS), Math.floor(b / COLS)),
        ];
        const [c0, c1] = [Math.min(a % COLS, b % COLS), Math.max(a % COLS, b % COLS)];
        now.clear();
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) now.add(r * COLS + c);
        say(`extend · ${nameOf(anchor())}:${nameOf(at)}`);
      } else if (p.modifiers.add) {
        if (now.has(at)) now.delete(at);
        else now.add(at);
        setAnchor(at);
        say(`add · ${nameOf(at)}`);
      } else {
        now.clear();
        now.add(at);
        setAnchor(at);
        say(`select · ${nameOf(at)}`);
      }
      setPicked(now);
    },
    double: (p) => {
      const at = cellOf(p);
      if (at === null) return;
      setEditing(at);
      say(`edit · ${nameOf(at)}`);
      queueMicrotask(() => {
        input?.focus();
        input?.select();
      });
    },
    menu: (p) => {
      const at = cellOf(p);
      if (at !== null && !picked().has(at)) {
        setPicked(new Set([at]));
        setAnchor(at);
      }
      setMenu({ x: p.x, y: p.y });
      say(`menu · ${nameOf(at ?? anchor())}`);
      queueMicrotask(() => {
        if (menuEl) placeElement(menuEl, { x: p.x, y: p.y });
        menuEl?.querySelector<HTMLElement>('button')?.focus();
      });
    },
  });

  createLayer(() => ({
    open: menu() !== null,
    inside: () => [menuEl],
    onDismiss: () => setMenu(null),
  }));
  const clear = createPressable(() => ({
    onPress: () => {
      const all = picked();
      setValues((v) => v.map((x, i) => (all.has(i) ? '' : x)));
      setMenu(null);
      say(`cleared ${String(all.size)} cell${all.size === 1 ? '' : 's'}`);
    },
  }));

  return (
    <div class={styles.centre}>
      <div class={styles.sheet}>
        <For each={[meant().id]}>{() => <p class={styles.meant}>{meant().text}</p>}</For>
        <div ref={canvas.surface} class={styles.cells} role="grid" aria-label="Mini grid">
          <For each={values()}>
            {(value, i) => (
              <div
                ref={cell}
                class={styles.cell}
                role="gridcell"
                tabindex="-1"
                data-cell={String(i())}
                data-subject={i() === 0 ? '' : undefined}
                aria-selected={picked().has(i()) ? 'true' : 'false'}
              >
                <Show when={editing() === i()} fallback={value}>
                  <input
                    ref={(el) => (input = el)}
                    class={styles.cellEdit}
                    value={value}
                    aria-label={`Edit ${nameOf(i())}`}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') save('');
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        setEditing(null);
                        say('Escape · edit cancelled', true);
                      }
                    }}
                  />
                </Show>
              </div>
            )}
          </For>
        </div>
      </div>
      <Show when={menu()}>
        <div ref={(el) => (menuEl = el)} class={styles.menu} role="menu">
          <button ref={clear} class={styles.menuRow} type="button" role="menuitem">
            Clear
          </button>
        </div>
      </Show>
    </div>
  );
}
