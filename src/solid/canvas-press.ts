import { getOwner, onCleanup } from 'solid-js';
import { canvasPress, type CanvasPress, type CanvasPressOptions, type CanvasTarget } from '../core/canvas-press.ts';

export interface SolidCanvasPress {
  /** The surface's `ref`. */
  readonly surface: (el: HTMLElement) => void;
  /** A target's `ref`. */
  target(target: CanvasTarget): (el: HTMLElement) => void;
  /** The press itself, for options that change. */
  readonly press: CanvasPress;
}

/**
 * Canvas press for a Solid tree: one per surface, made once (a module or the surface's component), its
 * `surface` ref on the surface and `target(...)` refs on the things inside it, in any order.
 */
export function createCanvasPress(options: CanvasPressOptions = {}): SolidCanvasPress {
  const press = canvasPress(options);
  // Cleanups are registered where the refs are made (a component body), never in a ref callback, which Solid
  // forbids. A press made outside any owner (a module) lives as long as the page.
  const surfaces: (() => void)[] = [];
  if (getOwner())
    onCleanup(() => {
      for (const stop of surfaces.splice(0)) stop();
    });
  return {
    press,
    surface: (el) => {
      surfaces.push(press.attach(el));
    },
    target: (target) => {
      const stops: (() => void)[] = [];
      if (getOwner())
        onCleanup(() => {
          for (const stop of stops.splice(0)) stop();
        });
      return (el) => {
        stops.push(press.target(el, target));
      };
    },
  };
}
