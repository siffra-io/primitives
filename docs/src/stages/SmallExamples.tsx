/** The small live examples under the stages of Pressable, Canvas press, Layer and Placement. */
import { For, Show, createSignal } from 'solid-js';
import { createCanvasPress, createLayer, createPressable } from '@siffralabs/primitives/solid';
import { placeElement } from '@siffralabs/primitives';
import styles from './examples.module.css';

/** Pressable: a link pressed like a button, and a disabled one beside it that can be turned on. */
export function LinkAndDisabled() {
  const [on, setOn] = createSignal(false);
  const [count, setCount] = createSignal(0);
  const save = createPressable(() => ({ disabled: !on(), onPress: () => setCount((n) => n + 1) }));
  const toggle = createPressable(() => ({ onPress: () => setOn(!on()) }));
  return (
    <>
      <button ref={save} class={styles.button} type="button">
        Save · {count()}
      </button>
      <button ref={toggle} class={styles.textButton} type="button" aria-pressed={on() ? 'true' : 'false'}>
        {on() ? 'Disable Save' : 'Enable Save'}
      </button>
    </>
  );
}

/** Pressable with keepFocus: a toolbar button that leaves the caret in the field. */
export function KeepFocus() {
  let field: HTMLInputElement | undefined;
  const bold = createPressable(() => ({
    keepFocus: true,
    onPress: () => {
      if (!field) return;
      field.value = field.value.toUpperCase();
    },
  }));
  return (
    <>
      <input ref={(el) => (field = el)} class={styles.field} value="press the button" aria-label="Text" />
      <button ref={bold} class={styles.button} type="button">
        Shout
      </button>
      <span class={styles.small}>The caret stays in the field.</span>
    </>
  );
}

/** Pressable on anything: a card that is pressed whole, by pointer or keyboard. */
export function WholeCard() {
  const [source, setSource] = createSignal('nothing yet');
  const card = createPressable(() => ({ onPress: (p) => setSource(p.source) }));
  return (
    <>
      <div ref={card} class={styles.pressCard} role="button" tabindex="0">
        Open the report
      </div>
      <span class={styles.small}>Pressed by {source()}</span>
    </>
  );
}

/** Canvas press: a field on the surface keeps its own presses. */
export function OwnsPress() {
  const [said, setSaid] = createSignal('Press the tile, then the field');
  const canvas = createCanvasPress();
  const tile = canvas.target({ press: () => setSaid('The tile heard it') });
  return (
    <div ref={canvas.surface} class={styles.surface}>
      <div ref={tile} class={styles.tile}>
        Tile
        <input
          class={styles.field}
          aria-label="Name"
          value="a field inside"
          onFocus={() => setSaid('The field kept its press')}
        />
      </div>
      <span class={styles.small}>{said()}</span>
    </div>
  );
}

/** Canvas press: a menu press on the bare surface. */
export function SurfaceMenu() {
  const [said, setSaid] = createSignal('Right press anywhere here');
  const canvas = createCanvasPress();
  const bare = canvas.target({
    press: () => setSaid('A press on the surface'),
    menu: (p) => setSaid(`A menu press at ${String(Math.round(p.x))}, ${String(Math.round(p.y))}`),
  });
  return (
    <div ref={canvas.surface} class={styles.surface}>
      <div ref={bare} class={styles.bare}>
        {said()}
      </div>
    </div>
  );
}

/** Canvas press: intercept claims presses while pointing. */
export function Pointing() {
  const [on, setOn] = createSignal(false);
  const [picked, setPicked] = createSignal<readonly string[]>([]);
  const canvas = createCanvasPress({
    intercept: (p) => {
      if (!on()) return false;
      setPicked((all) => [...all, p.target.textContent]);
      return true;
    },
  });
  const tile = canvas.target({ press: () => setPicked([]) });
  const toggle = createPressable(() => ({ onPress: () => setOn(!on()) }));
  return (
    <div ref={canvas.surface} class={styles.surface}>
      <button ref={toggle} class={styles.textButton} type="button" aria-pressed={on() ? 'true' : 'false'}>
        {on() ? 'Pointing: on' : 'Pointing: off'}
      </button>
      <div class={styles.row3}>
        <For each={['A1', 'B1', 'C1']}>
          {(name) => (
            <div ref={tile} class={styles.tile}>
              {name}
            </div>
          )}
        </For>
      </div>
      <span class={styles.small}>={picked().join('+') || '…'}</span>
    </div>
  );
}

/** Layer: a popover whose button is inside it, so a press there toggles. */
export function Popover() {
  const [open, setOpen] = createSignal(false);
  let button: HTMLElement | undefined;
  let pop: HTMLElement | undefined;
  createLayer(() => ({ open: open(), inside: () => [pop, button], onDismiss: () => setOpen(false) }));
  const press = createPressable(() => ({ onPress: () => setOpen(!open()) }));
  return (
    <div class={styles.anchor}>
      <button
        ref={(el) => {
          button = el;
          press(el);
        }}
        class={styles.button}
        type="button"
        aria-expanded={open() ? 'true' : 'false'}
      >
        Filter
      </button>
      <Show when={open()}>
        <div ref={(el) => (pop = el)} class={styles.popover}>
          Press outside, or Esc.
        </div>
      </Show>
    </div>
  );
}

/** Layer: a dialog that keeps Tab inside. */
export function TrappedDialog() {
  const [open, setOpen] = createSignal(false);
  let box: HTMLElement | undefined;
  createLayer(() => ({ open: open(), inside: () => [box], trapFocus: true, onDismiss: () => setOpen(false) }));
  const show = createPressable(() => ({
    onPress: () => {
      setOpen(true);
      queueMicrotask(() => box?.querySelector('button')?.focus());
    },
  }));
  const keep = createPressable(() => ({ onPress: () => setOpen(false) }));
  return (
    <>
      <button ref={show} class={styles.button} type="button">
        Delete…
      </button>
      <Show when={open()}>
        <div ref={(el) => (box = el)} class={styles.dialog} role="alertdialog" aria-label="Delete?">
          <span>Tab goes round.</span>
          <button ref={keep} class={styles.textButton} type="button">
            Keep
          </button>
          <button ref={keep} class={styles.button} type="button">
            Delete
          </button>
        </div>
      </Show>
    </>
  );
}

/** Layer: a field that takes Escape first (clearing itself), so the layer stays. */
export function EscapeFirst() {
  const [open, setOpen] = createSignal(false);
  let pop: HTMLElement | undefined;
  createLayer(() => ({ open: open(), inside: () => [pop], onDismiss: () => setOpen(false) }));
  const press = createPressable(() => ({
    onPress: () => {
      setOpen(true);
      queueMicrotask(() => pop?.querySelector('input')?.focus());
    },
  }));
  return (
    <div class={styles.anchor}>
      <button ref={press} class={styles.button} type="button">
        Search
      </button>
      <Show when={open()}>
        <div ref={(el) => (pop = el)} class={styles.popover}>
          <input
            class={styles.field}
            aria-label="Search"
            value="clear me with Esc"
            onKeyDown={(event) => {
              if (event.key !== 'Escape' || event.currentTarget.value === '') return;
              event.preventDefault();
              event.currentTarget.value = '';
            }}
          />
        </div>
      </Show>
    </div>
  );
}

/** Placement: a context menu at the pointer, growing away from the edges. */
export function ContextMenu() {
  const [at, setAt] = createSignal<{ x: number; y: number } | null>(null);
  let menu: HTMLElement | undefined;
  createLayer(() => ({ open: at() !== null, inside: () => [menu], onDismiss: () => setAt(null) }));
  return (
    <div
      class={styles.bare}
      onContextMenu={(event) => {
        event.preventDefault();
        const p = { x: event.clientX, y: event.clientY };
        setAt(p);
        queueMicrotask(() => {
          if (menu) placeElement(menu, p);
        });
      }}
    >
      Right press near an edge
      <Show when={at()}>
        <div ref={(el) => (menu = el)} class={styles.fixedMenu}>
          <span>Copy</span>
          <span>Paste</span>
          <span>Delete</span>
        </div>
      </Show>
    </div>
  );
}

/** Placement: a tooltip above its button (below when there is no room), shown while hovered or focused. */
export function Above() {
  let tip: HTMLElement | undefined;
  let button: HTMLElement | undefined;
  const [on, setOn] = createSignal(false);
  const show = (yes: boolean): void => {
    setOn(yes);
    if (yes)
      queueMicrotask(() => {
        if (tip && button) placeElement(tip, button, { side: 'top', align: 'center', offset: 8 });
      });
  };
  const ref = createPressable(() => ({ onHoverChange: show }));
  return (
    <>
      <button
        ref={(el) => {
          button = el;
          ref(el);
        }}
        class={styles.button}
        type="button"
        onFocus={() => {
          show(true);
        }}
        onBlur={() => {
          show(false);
        }}
      >
        Hover me
      </button>
      <Show when={on()}>
        <div ref={(el) => (tip = el)} class={styles.tip} role="tooltip">
          Above, or below if no room
        </div>
      </Show>
    </>
  );
}

/** Placement: a submenu beside its row, overlapping the menu's edge by 4 px. */
export function Submenu() {
  const [open, setOpen] = createSignal(false);
  let row: HTMLElement | undefined;
  let sub: HTMLElement | undefined;
  const hover = createPressable(() => ({
    onHoverChange: (yes) => {
      setOpen(yes);
      if (yes)
        queueMicrotask(() => {
          if (sub && row) placeElement(sub, row, { side: 'right', offset: -4 });
        });
    },
  }));
  return (
    <div class={styles.list}>
      <div class={styles.menuRow}>Cut</div>
      <div
        ref={(el) => {
          row = el;
          hover(el);
        }}
        class={styles.menuRow}
      >
        Paste special ›
        <Show when={open()}>
          <div ref={(el) => (sub = el)} class={styles.fixedMenu}>
            <span>Values</span>
            <span>Formats</span>
          </div>
        </Show>
      </div>
      <div class={styles.menuRow}>Delete</div>
    </div>
  );
}
