/**
 * Menu's demo, on its page's stage and on the landing's "Put together" card. A File button, or
 * a right press anywhere, opens the menu: it rises 8 px from 96% and fades in (120 ms, settle), and fades out
 * (80 ms, exit). Export has a submenu: it opens after a 120 ms rest or at once with →, sliding 8 px in from
 * its parent's side; the pointer can cut the corner toward it (the safe path, up to 400 ms, drawn while it is
 * used). Typing jumps to the first match (the letters show). A pick flashes its row once (80 ms), then the menu
 * closes. Escape closes one level, and focus goes back to its row.
 */
import { For, Show, createSignal, onCleanup } from 'solid-js';
import { createPressable } from '@siffralabs/primitives/solid';
import { menu, type Menu, type Point } from '@siffralabs/primitives';
import type { StageKit } from '../site/Stage.tsx';
import styles from './compositions.module.css';

const ROWS = [
  { label: 'New' },
  { label: 'Duplicate' },
  { label: 'Export', sub: ['PDF', 'PNG', 'CSV'] },
  { label: 'Rename' },
  { label: 'Delete', off: true },
];
/** The close fade and the pick flash, in ms. */
const CLOSE = 80;
const FLASH = 80;
/** A little after the menu's typed letters clear (a second after the last). */
const TYPED_CLEAR = 1050;

const noKit: StageKit = { log: () => undefined, slow: () => 1 };

export function MenuDemo(props: { kit?: StageKit; small?: boolean }) {
  const kit = (): StageKit => props.kit ?? noKit;
  let area: HTMLElement | undefined;
  let main: HTMLElement | undefined;
  let sub: HTMLElement | undefined;
  let button: HTMLElement | undefined;
  /** Where the menu opens, in the area's px; null while shut. */
  const [at, setAt] = createSignal<Point | null>(null);
  const [closing, setClosing] = createSignal(false);
  const [on, setOn] = createSignal(-1);
  const [subOpen, setSubOpen] = createSignal(false);
  const [subOn, setSubOn] = createSignal(-1);
  const [subTop, setSubTop] = createSignal(0);
  const [typed, setTyped] = createSignal('');
  const [flash, setFlash] = createSignal('');
  const [path, setPath] = createSignal<string | null>(null);
  let behaviour: Menu | null = null;
  let subBehaviour: Menu | null = null;
  let keyboard = false;
  let timer = 0;
  let typedTimer = 0;
  onCleanup(() => {
    window.clearTimeout(timer);
    window.clearTimeout(typedTimer);
    subBehaviour?.dispose(false);
    behaviour?.dispose(false);
  });

  const local = (p: Point): Point => {
    const box = area?.getBoundingClientRect();
    return { x: p.x - (box?.left ?? 0), y: p.y - (box?.top ?? 0) };
  };
  const closeSub = (focusRow: boolean): void => {
    if (!subOpen()) return;
    subBehaviour?.dispose(false);
    subBehaviour = null;
    setSubOpen(false);
    setSubOn(-1);
    setPath(null);
    if (focusRow) {
      main?.focus({ preventScroll: true });
      behaviour?.highlight(2);
    }
  };
  const close = (why: string, back = true): void => {
    if (!at() || closing()) return;
    closeSub(false);
    behaviour?.dispose(back);
    behaviour = null;
    setTyped('');
    setOn(-1);
    setClosing(true);
    kit().log(`close · ${why}`, why === 'Esc', 'close');
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      setClosing(false);
      setAt(null);
    }, CLOSE * kit().slow());
  };
  const picked = (label: string): void => {
    setFlash(label);
    kit().log(`pick · ${label} · the row flashes, then it closes`);
    window.setTimeout(() => {
      setFlash('');
      close('picked');
    }, FLASH * kit().slow());
  };
  const openSub = (index: number, byKeys: boolean): void => {
    if (index !== 2 || !main) return;
    const row = main.querySelectorAll<HTMLElement>('[data-row]')[index];
    setSubTop(row?.offsetTop ?? 0);
    subByKeys = byKeys;
    setSubOpen(true);
    kit().log(`Export › · ${byKeys ? '→, at once' : 'after a 120 ms rest'}`, false, 'Export ›');
  };
  let subByKeys = false;
  /** The submenu is on the page. */
  const attachSub = (el: HTMLElement): void => {
    const byKeys = subByKeys;
    subBehaviour = menu(el, {
      items: () => [...el.querySelectorAll<HTMLElement>('[data-row]')],
      submenu: true,
      start: byKeys ? 0 : -1,
      origin: main ?? null,
      onHighlight: setSubOn,
      onAction: (i) => {
        picked(`Export as ${ROWS[2]?.sub?.[i] ?? ''}`);
      },
      onClose: (reason) => {
        if (reason === 'tab' || reason === 'outside') {
          close(reason);
          return;
        }
        closeSub(true);
        kit().log(`${reason === 'left' ? '←' : 'Esc'} · one level, back to Export`, true);
      },
    });
    if (byKeys) el.focus({ preventScroll: true });
  };
  const open = (p: Point, byKeys: boolean): void => {
    window.clearTimeout(timer);
    behaviour?.dispose(false);
    closeSub(false);
    setClosing(false);
    keyboard = byKeys;
    // Already on the page (a right press while open, or reopened while fading): its ref will not run again.
    const shown = at() !== null && main;
    setAt(p);
    if (shown) {
      queueMicrotask(() => {
        attach(shown);
      });
    }
    kit().log(`open · ${byKeys ? 'from the keys, first row lit' : 'from the pointer'}`);
  };

  const showTyped = (): void => {
    setTyped(behaviour?.typed() ?? '');
    window.clearTimeout(typedTimer);
    typedTimer = window.setTimeout(() => {
      setTyped(behaviour?.typed() ?? '');
    }, TYPED_CLEAR);
  };

  /** The menu is on the page: it takes focus and its behaviour starts. */
  const attach = (el: HTMLElement): void => {
    behaviour = menu(el, {
      items: () => [...el.querySelectorAll<HTMLElement>(':scope > [data-row]')],
      start: keyboard ? 0 : -1,
      origin: button ?? null,
      inside: () => [sub, button],
      onHighlight: setOn,
      onAction: (i) => {
        picked(ROWS[i]?.label ?? '');
      },
      onSubmenu: openSub,
      onSubmenuClose: () => {
        closeSub(false);
      },
      submenuElement: () => sub,
      onSafePath: (triangle) => {
        setPath(
          triangle
            ? triangle
                .map((q) => local(q))
                .map((q) => `${String(q.x)},${String(q.y)}`)
                .join(' ')
            : null,
        );
        if (triangle) kit().log('safe path · cutting the corner, Export stays open', false, 'safe path');
      },
      onClose: (reason) => {
        close(reason === 'escape' ? 'Esc' : reason);
      },
    });
    // The letters typed so far, read once the menu has heard the key.
    el.addEventListener('keydown', () => {
      queueMicrotask(showTyped);
    });
    // After menu(), which makes it focusable.
    el.focus({ preventScroll: true });
  };

  const press = createPressable(() => ({
    onPress: (p) => {
      if (at() && !closing()) {
        close('the button again');
        return;
      }
      const box = button?.getBoundingClientRect();
      if (box) open(local({ x: box.left, y: box.bottom + 8 }), p.source === 'keyboard');
    },
  }));

  return (
    <div
      ref={(el) => (area = el)}
      class={styles.menuArea}
      data-small={props.small ? '' : undefined}
      onContextMenu={(event) => {
        event.preventDefault();
        open(local({ x: event.clientX, y: event.clientY }), false);
      }}
    >
      <button
        ref={(el) => {
          button = el;
          press(el);
        }}
        class={styles.fileButton}
        type="button"
        aria-haspopup="menu"
        aria-expanded={at() && !closing() ? 'true' : 'false'}
      >
        File <span aria-hidden="true">▾</span>
      </button>
      <span class={styles.hint}>or right press anywhere</span>
      <p class={styles.note}>safe path: cut the corner, the submenu stays</p>
      <Show when={typed()}>
        <span class={styles.typed}>typed: “{typed().toUpperCase()}”</span>
      </Show>
      <Show when={path()}>
        {(points) => (
          <svg class={styles.path} aria-hidden="true">
            <polygon points={points()} />
          </svg>
        )}
      </Show>
      <Show when={at()}>
        {(p) => (
          <div
            class={styles.menuWrap}
            style={{ translate: `${String(p().x)}px ${String(p().y)}px` }}
            data-closing={closing() ? '' : undefined}
          >
            <div
              ref={(el) => {
                main = el;
                // On the page after its ref: focus can move into it then.
                queueMicrotask(() => {
                  attach(el);
                });
              }}
              class={styles.menu}
              aria-label="File"
              data-subject=""
            >
              <For each={ROWS}>
                {(row, i) => (
                  <div
                    class={styles.row}
                    role="menuitem"
                    data-row=""
                    aria-disabled={row.off ? 'true' : undefined}
                    aria-haspopup={row.sub ? 'menu' : undefined}
                    aria-expanded={row.sub ? (subOpen() ? 'true' : 'false') : undefined}
                    data-lit={on() === i() || (row.sub && subOpen()) ? '' : undefined}
                    data-flash={flash() === row.label ? '' : undefined}
                  >
                    {row.label}
                    <Show when={row.sub}>
                      <span class={styles.chevron} aria-hidden="true">
                        ›
                      </span>
                    </Show>
                  </div>
                )}
              </For>
            </div>
            <Show when={subOpen()}>
              <div
                ref={(el) => {
                  sub = el;
                  queueMicrotask(() => {
                    attachSub(el);
                  });
                }}
                class={`${styles.menu} ${styles.sub}`}
                aria-label="Export"
                tabindex="-1"
                style={{ top: `${String(subTop() - 8)}px` }}
              >
                <For each={ROWS[2]?.sub ?? []}>
                  {(label, i) => (
                    <div
                      class={styles.row}
                      role="menuitem"
                      data-row=""
                      data-lit={subOn() === i() ? '' : undefined}
                      data-flash={flash() === `Export as ${label}` ? '' : undefined}
                    >
                      {label}
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </div>
        )}
      </Show>
    </div>
  );
}
