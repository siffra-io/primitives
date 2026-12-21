/**
 * Toggle: something pressed to flip between two states, sometimes three. A checkbox (on, off, mixed), a switch,
 * a toggle button, or a disclosure that opens and closes a panel. Behaviour only, built on Pressable: one
 * press flips it, from a pointer, the keyboard or a screen reader, and the state goes out as ARIA and as
 * `data-state` (`on`, `off`, `mixed`; a disclosure's `open`, `closed`, on its panel too). The look is yours.
 */
import { pressable, type PressableOptions, type PressEvent } from './pressable.ts';

export type Checked = boolean | 'mixed';
export type ToggleKind = 'checkbox' | 'switch' | 'button' | 'disclosure';

export interface ToggleOptions extends Omit<PressableOptions, 'onPress'> {
  /** What it is: its role and which ARIA state it carries. Default `checkbox`. */
  readonly kind?: ToggleKind;
  /** Its state, when yours to keep (it changes only when you pass a new one). Leave it out to let it keep its own. */
  readonly checked?: Checked;
  /** Its first state, when it keeps its own. Default off. */
  readonly defaultChecked?: Checked;
  /** A press asks for `next`: on from mixed, otherwise the other state. */
  readonly onChange?: (next: boolean, press: PressEvent) => void;
  /** A disclosure's panel: named in `aria-controls`, and given the same `data-state`. */
  readonly controls?: () => HTMLElement | null | undefined;
}

export interface Toggle {
  /** Its state now. */
  checked(): Checked;
  update(options: ToggleOptions): void;
  dispose(): void;
}

let ids = 0;

/** The parent's state for its children's: on when all are, off when none are, mixed between. */
export function mixedOf(children: readonly boolean[]): Checked {
  const on = children.filter(Boolean).length;
  return on === 0 ? false : on === children.length ? true : 'mixed';
}

export function toggle(el: HTMLElement, initial: ToggleOptions = {}): Toggle {
  let o = initial;
  let own: Checked = o.defaultChecked ?? false;
  const now = (): Checked => o.checked ?? own;

  const paint = (): void => {
    const kind = o.kind ?? 'checkbox';
    const state = now();
    const native = el instanceof HTMLInputElement;
    if (kind === 'checkbox' || kind === 'switch') {
      if (native) {
        el.checked = state === true;
        el.indeterminate = state === 'mixed';
      } else el.setAttribute('role', kind);
      el.setAttribute('aria-checked', state === 'mixed' ? 'mixed' : String(state));
    } else if (kind === 'button') {
      el.setAttribute('aria-pressed', state === 'mixed' ? 'mixed' : String(state));
    } else {
      el.setAttribute('aria-expanded', String(state === true));
      const panel = o.controls?.();
      if (panel) {
        if (!panel.id) panel.id = `toggle-panel-${String(++ids)}`;
        el.setAttribute('aria-controls', panel.id);
        panel.dataset.state = state === true ? 'open' : 'closed';
      }
    }
    el.dataset.state =
      kind === 'disclosure' ? (state === true ? 'open' : 'closed') : state === 'mixed' ? 'mixed' : state ? 'on' : 'off';
  };

  const flip = (p: PressEvent): void => {
    const next = now() !== true;
    if (o.checked === undefined) own = next;
    paint();
    o.onChange?.(next, p);
  };
  const press = pressable(el, { ...o, onPress: flip });
  paint();

  return {
    checked: now,
    update(next) {
      o = next;
      press.update({ ...o, onPress: flip });
      paint();
    },
    dispose() {
      press.dispose();
    },
  };
}
