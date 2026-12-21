import { onCleanup } from 'solid-js';
import { textEdit, type EditTarget, type TextEdit, type TextEditOptions } from '../core/text-edit.ts';

/** Text edit for a Solid tree: the handle, let go of when the owner goes. */
export function createTextEdit<T extends EditTarget>(options: TextEditOptions<T>): TextEdit<T> {
  const edit = textEdit(options);
  // Made here, never in a ref callback: Solid allows no cleanup there.
  onCleanup(() => {
    edit.dispose();
  });
  return edit;
}
