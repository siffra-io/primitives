/**
 * Text edit's stage: a 3 × 2 sheet (Region, Units, Price) and a multi-line Note, on pink. A cell
 * is a value at rest; typing on it opens an edit over it that replaces the value, a press on the cell that
 * already has the ring opens it with the caret where the press was, F2 or a double press opens it with the whole
 * text selected. Enter, Tab and (after typing) the arrows save and move on; Escape puts the old value back.
 * Units must be a number: a refused save stays open, shakes and says why.
 *
 * Motion (P5c): opening is instant (typing must never lose a key). The ring draws in (80 ms, glide); a save
 * settles the value with a 2 px rise (160 ms, settle); a cancel crossfades to the old value (120 ms, exit); a
 * refusal shakes on x over 240 ms and the reason pops in (120 ms, 4 px). Reduced motion: no shake, the ring
 * flashes red twice.
 */
import { For, Show, createSignal, untrack } from 'solid-js';
import { createTextEdit } from '@siffralabs/primitives/solid';
import type { EditLeave, EditStart, EditTarget } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import { reduced } from '../site/motion.ts';
import styles from './text-edit.module.css';

/** The site's durations, times slow motion. */
const SAVE = 160;
const CANCEL = 120;
const SHAKE = 240;
const FLASH = 120;
/** A save's rise, in px. */
const RISE = 2;
const SETTLE = 'cubic-bezier(.16,1,.3,1)';
const EXIT = 'cubic-bezier(.4,0,1,1)';

const noKit: StageKit = { log: () => undefined, slow: () => 1 };

/** Where a leave moves the active cell, in rows and columns. */
const stepOf = (how: EditLeave): [number, number] | null => {
  if (how.by === 'enter') return [how.back ? -1 : 1, 0];
  if (how.by === 'tab') return [0, how.back ? -1 : 1];
  if (how.by === 'arrow')
    return how.direction === 'up'
      ? [-1, 0]
      : how.direction === 'down'
        ? [1, 0]
        : how.direction === 'left'
          ? [0, -1]
          : [0, 1];
  return null;
};
const startWords = (start: EditStart): string =>
  start === 'replace'
    ? 'by typing'
    : start === 'all'
      ? 'all selected'
      : start === 'end'
        ? 'caret at the end'
        : 'press at x';
const leaveWords = (how: EditLeave): string =>
  how.by === 'enter'
    ? `Enter → ${how.back ? 'row above' : 'next row'}`
    : how.by === 'tab'
      ? `Tab → ${how.back ? 'cell before' : 'next cell'}`
      : how.by === 'arrow'
        ? `arrow → ${how.direction}`
        : how.by === 'elsewhere'
          ? 'press outside'
          : 'Esc';

export interface CellProps {
  /** Its name in the log. */
  readonly name: string;
  readonly value: string;
  readonly kit: StageKit;
  /** The answer to a save: a reason refuses it. */
  readonly check?: (text: string) => string | null;
  /** Several lines (a note). */
  readonly lines?: boolean;
  /** What a press does on a cell that already has the ring. Default: the caret where it was pressed. */
  readonly press?: 'x' | 'all';
  /** The cell has the ring (it is the active one). */
  readonly active?: boolean;
  /** A press or a key gave it the ring. */
  readonly onActive?: () => void;
  /** The edit ended and the ring should move on (by rows, columns). */
  readonly onMove?: (rows: number, cols: number) => void;
  readonly label?: string;
  readonly subject?: boolean;
}

/** One value that edits in place (a cell of the sheet, the note, or a small example). */
export function EditCell(props: CellProps) {
  let field: HTMLInputElement | HTMLTextAreaElement | undefined;
  let shown: HTMLSpanElement | undefined;
  let box: HTMLDivElement | undefined;
  const [value, setValue] = createSignal(untrack(() => props.value));
  const [reason, setReason] = createSignal<string | null>(null);
  const [open, setOpen] = createSignal(false);
  const slow = (): number => props.kit.slow();

  const shake = (): void => {
    if (!box) return;
    if (reduced()) {
      box.animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], {
        duration: FLASH * slow(),
      });
      return;
    }
    box.animate(
      [0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${String(x)}px)` })),
      { duration: SHAKE * slow(), easing: SETTLE },
    );
  };

  const edit = createTextEdit<EditTarget>({
    field: () => field,
    onRefused: (why) => {
      setReason(why);
      if (why) {
        shake();
        props.kit.log(`refused · “${why}”`, true, 'refused');
      }
    },
  });

  const begin = (start: EditStart): void => {
    setOpen(true);
    props.kit.log(`open · ${startWords(start)} · ${props.name}`);
    edit.open(
      {
        original: value(),
        lines: props.lines,
        save: (text) => props.check?.(text) ?? undefined,
        done: (how, saved) => {
          setOpen(false);
          setReason(null);
          const text = field?.value ?? value();
          if (saved) {
            setValue(text);
            shown?.animate([{ transform: `translateY(${String(-RISE)}px)` }, { transform: 'none' }], {
              duration: SAVE * slow(),
              easing: SETTLE,
            });
            props.kit.log(`save · ${leaveWords(how)}`);
          } else if (how.by === 'escape' && !props.lines) {
            shown?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CANCEL * slow(), easing: EXIT });
            props.kit.log('cancel · Esc · old value back', true);
          } else props.kit.log(`unchanged · ${leaveWords(how)}`);
          if (how.by !== 'elsewhere') box?.focus({ preventScroll: true });
          const step = stepOf(how);
          if (step) props.onMove?.(step[0], step[1]);
        },
      },
      start,
    );
  };

  const onKey = (event: KeyboardEvent): void => {
    // Only the cell's own keys at rest: the field's keys (an Enter that just saved) bubble here too.
    if (open() || event.target !== box || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey)
      return;
    if (event.key === 'F2' || (event.key === 'Enter' && !event.shiftKey)) {
      event.preventDefault();
      begin(event.key === 'F2' ? 'all' : 'end');
    } else if (event.key.length === 1 && event.key !== ' ') {
      // Typing over the value: the field opens empty and takes focus inside this key, so the key lands in it.
      begin('replace');
    } else if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault();
      begin('replace');
    }
  };

  return (
    <div class={styles.cellWrap}>
      <Show when={props.label}>
        <span class={styles.head}>{props.label}</span>
      </Show>
      <div
        ref={(el) => (box = el)}
        class={styles.cell}
        tabindex={props.active === false ? -1 : 0}
        data-lines={props.lines ? '' : undefined}
        data-active={props.active ? '' : undefined}
        data-open={open() ? '' : undefined}
        data-refused-cell={reason() ? '' : undefined}
        aria-label={`${props.name}: ${value()}`}
        onKeyDown={onKey}
        onFocus={() => props.onActive?.()}
        onPointerDown={(event) => {
          if (open() || event.button !== 0) return;
          const had = document.activeElement === box;
          props.onActive?.();
          if (had || props.press === 'all') {
            event.preventDefault();
            begin(props.press === 'all' ? 'all' : { x: event.clientX });
          }
        }}
        onDblClick={() => {
          if (open()) field?.select();
          else begin('all');
        }}
      >
        <span ref={(el) => (shown = el)} class={styles.value} data-hidden={open() ? '' : undefined}>
          {value()}
        </span>
        <Show
          when={props.lines}
          fallback={
            <input
              ref={(el) => (field = el)}
              class={styles.field}
              aria-label={props.name}
              spellcheck="false"
              data-subject={props.subject ? '' : undefined}
            />
          }
        >
          <textarea ref={(el) => (field = el)} class={styles.field} aria-label={props.name} spellcheck="false" />
        </Show>
      </div>
      <Show when={reason()}>
        <span class={styles.reason} role="alert">
          {reason()}
        </span>
      </Show>
    </div>
  );
}

const COLUMNS = ['Region', 'Units', 'Price'];
const ROWS = [
  ['North', '12', '4.50'],
  ['South', '9', '3.20'],
];
const number = (text: string): string | null => (/^\s*-?\d+([.,]\d+)?\s*$/.test(text) ? null : 'Must be a number');

export function TextEditStage(props: { kit?: StageKit }) {
  const kit = (): StageKit => props.kit ?? noKit;
  const [at, setAt] = createSignal<[number, number]>([0, 0]);
  let grid: HTMLDivElement | undefined;
  const focusAt = (r: number, c: number): void => {
    const row = Math.max(0, Math.min(ROWS.length - 1, r));
    const col = Math.max(0, Math.min(COLUMNS.length - 1, c));
    setAt([row, col]);
    const cells = grid?.querySelectorAll<HTMLElement>('[data-sheet-cell]');
    const cell = cells?.[row * COLUMNS.length + col];
    cell?.querySelector<HTMLElement>('[tabindex]')?.focus({ preventScroll: true });
  };

  return (
    <div class={styles.stage}>
      <div
        ref={(el) => (grid = el)}
        class={styles.sheet}
        role="grid"
        aria-label="Sales"
        onKeyDown={(event) => {
          // At rest, the arrows move the ring from cell to cell.
          if (!(event.target instanceof HTMLElement) || !event.target.matches('[tabindex]')) return;
          const [r, c] = at();
          const move: Record<string, [number, number]> = {
            ArrowUp: [r - 1, c],
            ArrowDown: [r + 1, c],
            ArrowLeft: [r, c - 1],
            ArrowRight: [r, c + 1],
          };
          const to = move[event.key];
          if (!to) return;
          event.preventDefault();
          focusAt(to[0], to[1]);
        }}
      >
        <For each={ROWS}>
          {(row, r) => (
            <div class={styles.sheetRow} role="row">
              <For each={row}>
                {(text, c) => (
                  <div data-sheet-cell="" role="gridcell">
                    <EditCell
                      name={COLUMNS[c()] ?? ''}
                      label={r() === 0 ? COLUMNS[c()] : undefined}
                      value={text}
                      kit={kit()}
                      check={c() === 0 ? undefined : number}
                      subject={r() === 0 && c() === 0}
                      active={at()[0] === r() && at()[1] === c()}
                      onActive={() => setAt([r(), c()])}
                      onMove={(dr, dc) => {
                        focusAt(r() + dr, c() + dc);
                      }}
                    />
                  </div>
                )}
              </For>
            </div>
          )}
        </For>
      </div>
      <div class={styles.note}>
        <EditCell name="Note" label="Note · multi-line" value={'Ship by Fri\ncall Dana first'} kit={kit()} lines />
        <p class={styles.margin}>Enter = new line · Esc or press outside saves</p>
      </div>
    </div>
  );
}

/** The landing's toy: one value, “Quarterly”. */
export function TextEditToy() {
  return (
    <div class={styles.toy}>
      <EditCell name="Report" value="Quarterly" kit={noKit} />
    </div>
  );
}

/** The three small examples: one way to open each. */
export function OpenWays() {
  return (
    <div class={styles.ways}>
      <EditCell name="Typing" value="12" kit={noKit} check={number} />
      <p class={styles.wayNote}>Tab here and type: replaces the value. Arrows save and move on.</p>
    </div>
  );
}
export function OpenAtX() {
  return (
    <div class={styles.ways}>
      <EditCell name="Press at x" value="North" kit={noKit} press="x" />
      <p class={styles.wayNote}>Press the value twice: the caret lands where you pressed. Arrows move the caret.</p>
    </div>
  );
}
export function OpenSelected() {
  return (
    <div class={styles.ways}>
      <EditCell name="Selected" value="North" kit={noKit} press="all" />
      <p class={styles.wayNote}>Press, F2 or a double press: the whole text selected. Arrows move the caret.</p>
    </div>
  );
}
