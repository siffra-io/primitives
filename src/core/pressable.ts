/**
 * Pressable: a control that is pressed, behaviour only.
 *
 * It owns the states a control shows while people use it, and puts them on the element as attributes for its
 * styles to read:
 *
 * - `data-hovered`: a mouse or pen is over it. Never from touch, where hover would stick after a tap.
 * - `data-pressed`: held. A pointer that slides off while held lets go of the look and gets it back when it
 *   returns; let go outside, nothing is pressed. Space and Enter hold it from the keyboard.
 * - `data-focus-visible`: it has focus that came from the keyboard.
 * - `data-disabled` (and `aria-disabled`): it can't be pressed now; none of the above shows.
 *
 * A press is a pointer let go over it, Space or Enter let go while it has focus, or a click with no pointer
 * behind it (a screen reader's). `onPress` hears each once, whatever the element is, so a `div` and a `button`
 * press alike. With `keepFocus`, pressing it leaves keyboard focus where it was (a toolbar button beside a text
 * field). It owns nothing about what a press means, and no tooltip: a disabled control can still have one.
 */
import { modifiersOf, type Modifiers } from './platform.ts';

/** What pressed it. `virtual` is a click with no pointer or key behind it. */
export type PressSource = 'mouse' | 'pen' | 'touch' | 'keyboard' | 'virtual';

export interface PressEvent {
  readonly source: PressSource;
  readonly modifiers: Modifiers;
  /** The element that was pressed. */
  readonly target: HTMLElement;
}

export interface PressableOptions {
  /** A whole press: down and let go over the element. */
  readonly onPress?: (press: PressEvent) => void;
  /** The press began: the pressed look is on. */
  readonly onPressStart?: (press: PressEvent) => void;
  /** The press ended, whether it pressed or not. */
  readonly onPressEnd?: (press: PressEvent) => void;
  /** The pointer came onto it or left it (never touch). */
  readonly onHoverChange?: (hovered: boolean) => void;
  /** It can't be pressed now. */
  readonly disabled?: boolean;
  /** A press leaves keyboard focus where it was. */
  readonly keepFocus?: boolean;
}

export interface Pressable {
  /** Changes options; the ones left out stay. */
  update(options: PressableOptions): void;
  /** Whether it is held now. */
  readonly pressed: boolean;
  /** Takes every listener and state attribute away. */
  dispose(): void;
}

const STATES = ['data-hovered', 'data-pressed', 'data-focus-visible'] as const;

const sourceOf = (event: PointerEvent): PressSource =>
  event.pointerType === 'touch' ? 'touch' : event.pointerType === 'pen' ? 'pen' : 'mouse';

export function pressable(el: HTMLElement, initial: PressableOptions = {}): Pressable {
  let o: PressableOptions = { ...initial };
  /** The pointer holding it, or null. */
  let pointer: number | null = null;
  let pointerSource: PressSource = 'mouse';
  /** Whether the holding pointer is over it now. */
  let over = false;
  /** The key holding it: Space or Enter. */
  let key: string | null = null;
  /** The click that follows a pointer press, already heard as the press. */
  let swallowClick = false;

  const set = (name: string, on: boolean): void => {
    el.toggleAttribute(name, on);
  };
  const press = (source: PressSource, event: MouseEvent | KeyboardEvent): PressEvent => ({
    source,
    modifiers: modifiersOf(event),
    target: el,
  });
  const showPressed = (): void => {
    set('data-pressed', !o.disabled && ((pointer !== null && over) || key !== null));
  };
  const showDisabled = (): void => {
    set('data-disabled', Boolean(o.disabled));
    if (o.disabled) el.setAttribute('aria-disabled', 'true');
    else el.removeAttribute('aria-disabled');
    if (o.disabled) for (const name of STATES) set(name, false);
  };

  const pointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== pointer) return;
    const inside = over;
    pointer = null;
    over = false;
    stopWatching();
    showPressed();
    const p = press(pointerSource, event);
    o.onPressEnd?.(p);
    if (event.type === 'pointerup' && inside && !o.disabled) {
      swallowClick = true;
      o.onPress?.(p);
    }
  };
  const watch = (): void => {
    document.addEventListener('pointerup', pointerUp, true);
    document.addEventListener('pointercancel', pointerUp, true);
  };
  const stopWatching = (): void => {
    document.removeEventListener('pointerup', pointerUp, true);
    document.removeEventListener('pointercancel', pointerUp, true);
  };
  let keyDown: KeyboardEvent | null = null;
  const keyUp = (event: KeyboardEvent): void => {
    if (event.key !== key) return;
    key = null;
    document.removeEventListener('keyup', keyUp, true);
    showPressed();
    // The modifiers are the ones held when the key went down: Ctrl is often let go first.
    const p = press('keyboard', keyDown ?? event);
    keyDown = null;
    o.onPressEnd?.(p);
    if (document.activeElement === el && !o.disabled && o.onPress) {
      event.preventDefault();
      // The click a button makes of this key is not a second press.
      swallowClick = el instanceof HTMLButtonElement;
      o.onPress(p);
    }
  };

  const listeners: [string, (event: never) => void][] = [
    [
      'pointerenter',
      (event: PointerEvent) => {
        if (event.pointerId === pointer) over = true;
        if (event.pointerType !== 'touch' && !o.disabled) {
          set('data-hovered', true);
          o.onHoverChange?.(true);
        }
        showPressed();
      },
    ],
    [
      'pointerleave',
      (event: PointerEvent) => {
        if (event.pointerId === pointer) over = false;
        if (el.hasAttribute('data-hovered')) {
          set('data-hovered', false);
          o.onHoverChange?.(false);
        }
        showPressed();
      },
    ],
    [
      'pointerdown',
      (event: PointerEvent) => {
        swallowClick = false;
        if (o.disabled || event.button !== 0 || pointer !== null) return;
        pointer = event.pointerId;
        pointerSource = sourceOf(event);
        over = true;
        watch();
        showPressed();
        o.onPressStart?.(press(pointerSource, event));
      },
    ],
    [
      'mousedown',
      (event: MouseEvent) => {
        if (o.keepFocus && !o.disabled) event.preventDefault();
      },
    ],
    [
      'click',
      (event: MouseEvent) => {
        if (swallowClick) {
          swallowClick = false;
          return;
        }
        // A click with nothing behind it: a screen reader, or `element.click()`.
        if (o.disabled || pointer !== null || key !== null) return;
        const p = press('virtual', event);
        o.onPressStart?.(p);
        o.onPressEnd?.(p);
        o.onPress?.(p);
      },
    ],
    [
      'keydown',
      (event: KeyboardEvent) => {
        if (event.target !== el || (event.key !== ' ' && event.key !== 'Enter')) return;
        // Ctrl, ⌘ and Shift are part of the press (Ctrl+Enter, like Ctrl+click), carried as its modifiers. Alt is
        // the system's (Alt+Space opens the window's menu on Windows).
        if (event.isComposing || event.altKey) return;
        // A link follows itself on Enter: its click is the press.
        if (event.key === 'Enter' && el instanceof HTMLAnchorElement && el.href) return;
        if (o.disabled) return;
        // With onPress the press is ours: no click of the browser's own, and no page scroll for Space. Without
        // it, a button's own click still comes.
        if (o.onPress) event.preventDefault();
        if (event.repeat || key !== null) return;
        key = event.key;
        keyDown = event;
        document.addEventListener('keyup', keyUp, true);
        showPressed();
        o.onPressStart?.(press('keyboard', event));
      },
    ],
    [
      'focus',
      () => {
        set('data-focus-visible', !o.disabled && el.matches(':focus-visible'));
      },
    ],
    [
      'blur',
      () => {
        set('data-focus-visible', false);
        if (key === null) return;
        // Focus left while a key held it: nothing is pressed.
        key = null;
        document.removeEventListener('keyup', keyUp, true);
        showPressed();
        o.onPressEnd?.({ source: 'keyboard', modifiers: { extend: false, add: false, alt: false }, target: el });
      },
    ],
  ];
  for (const [type, listener] of listeners) el.addEventListener(type, listener as EventListener);
  showDisabled();

  return {
    update(next) {
      o = { ...o, ...next };
      showDisabled();
      showPressed();
    },
    get pressed() {
      return el.hasAttribute('data-pressed');
    },
    dispose() {
      for (const [type, listener] of listeners) el.removeEventListener(type, listener as EventListener);
      stopWatching();
      document.removeEventListener('keyup', keyUp, true);
      for (const name of [...STATES, 'data-disabled']) set(name, false);
      if (o.disabled) el.removeAttribute('aria-disabled');
    },
  };
}
