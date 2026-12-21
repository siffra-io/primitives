import { createEffect, getOwner, onCleanup, runWithOwner } from 'solid-js';
import { openLayer, type LayerOptions, type OpenLayer } from '../core/layer.ts';

export interface SolidLayerOptions extends LayerOptions {
  /** Whether the layer is open. Turning it off closes it and returns focus. */
  readonly open: boolean;
}

/**
 * Layer for a Solid tree: open while `open` is true, closed (focus returned) when it turns false or the owner
 * goes. The other options are read again whenever what they read changes.
 */
export function createLayer(options: () => SolidLayerOptions): { readonly layer: () => OpenLayer | null } {
  let layer: OpenLayer | null = null;
  const owner = getOwner();
  runWithOwner(owner, () => {
    createEffect(options, (next) => {
      if (next.open && !layer) layer = openLayer(next);
      else if (next.open && layer) layer.update(next);
      else if (!next.open && layer) {
        layer.close();
        layer = null;
      }
    });
    onCleanup(() => {
      layer?.close();
      layer = null;
    });
  });
  return { layer: () => layer };
}
