/** The computer's own conventions for pointer modifiers. */

export type Platform = 'mac' | 'other';

/** The platform this page runs on. */
export const platform = (): Platform =>
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? 'mac' : 'other';

/** What the modifiers held during a press mean, in words rather than keys. */
export interface Modifiers {
  /** Shift: reach from what is there to here. */
  readonly extend: boolean;
  /** ⌘ on a Mac, Ctrl elsewhere: add to (or take from) what is there. */
  readonly add: boolean;
  /** Option on a Mac, Alt elsewhere. */
  readonly alt: boolean;
}

export function modifiersOf(event: MouseEvent | KeyboardEvent, on: Platform = platform()): Modifiers {
  return {
    extend: event.shiftKey,
    add: on === 'mac' ? event.metaKey : event.ctrlKey,
    alt: event.altKey,
  };
}

/** A press that asks for the context menu: the second button, or Control with the first on a Mac. */
export const asksMenu = (event: MouseEvent, on: Platform = platform()): boolean =>
  event.button === 2 || (on === 'mac' && event.button === 0 && event.ctrlKey);
