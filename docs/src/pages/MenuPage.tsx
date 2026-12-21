import { Stage } from '../site/Stage.tsx';
import { Example, Template } from '../site/Template.tsx';
import { MenuDemo } from '../stages/MenuDemo.tsx';

export function MenuPage() {
  return (
    <Template
      path="menu"
      lede="Open from a button or a right press. Resting on a row or → opens its submenu, and the pointer can cut the corner toward it: the safe path keeps it open. Typing jumps to the first match. Esc closes one level, and focus goes back to its row."
      stage={
        <Stage
          colour="blue"
          try={{
            Mouse: 'File · rest on Export · cut the corner to CSV · right press anywhere',
            Touch: 'tap File · tap Export · tap a format',
            Keyboard: 'Tab to File · Enter · type “re” · → on Export · ← · Esc',
          }}
          states={['data-highlighted', 'aria-expanded', 'data-flash']}
          demo={(kit) => <MenuDemo kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Made of">
            <p>
              Pressable opens it, Layer closes it on Esc, a press outside or Tab and gives focus back, Placement puts it
              by its button, and List keys walks the rows and finds them by their first letters.
            </p>
          </Example>
          <Example title="Motion">
            <p>
              Open 120 ms: from 96%, a fade and an 8 px rise (settle). Close 80 ms, a fade (exit). A submenu slides in 8
              px from its parent's side. A pick flashes its row once (80 ms), then the menu closes.
            </p>
          </Example>
        </>
      }
      usage={`import { menu } from '@handle/core';\n\nconst m = menu(list, {\n  items: () => [...list.querySelectorAll('[role=menuitem]')],\n  onAction: (i) => run(i),\n  onClose: () => m.dispose(true),\n});`}
      options={[
        ['items', 'fn → elements', '–', 'The rows, in order'],
        ['onAction', 'fn(i, how)', '–', 'A row picked (not one with a submenu)'],
        ['onClose', 'fn(reason)', '–', '"escape", "outside", "tab" or "left" (← in a submenu)'],
        ['onSubmenu', 'fn(i, keyboard)', '–', 'Open that row’s submenu'],
        ['onSubmenuClose', 'fn()', '–', 'The pointer rested on another row'],
        ['submenuElement', 'fn → element', '–', 'The open submenu, for the safe path'],
        ['safePath', 'ms', '400', 'How long cutting the corner holds'],
        ['onSafePath', 'fn(triangle | null)', '–', 'To draw the path while it is used'],
        ['rest', 'ms', '120', 'Resting on a row before its submenu opens'],
        ['start', 'index', '-1', '0 when opened from the keys'],
        ['submenu', 'boolean', 'false', 'It is one: ← asks it to close'],
        ['typeahead', 'boolean', 'true', 'Letters find a row'],
        ['inside', 'fn → elements', '–', 'Also the menu, for a press'],
        ['origin', 'element', 'focus at open', 'Where focus goes back'],
      ]}
      attributes={[
        ['role="menu", role="menuitem"', 'On the list and its rows'],
        ['data-highlighted', 'On the highlighted row'],
        ['aria-activedescendant', 'On the list, naming that row'],
        ['aria-haspopup, aria-expanded', 'On a row with a submenu (you set them)'],
      ]}
      keys={[
        ['↑ ↓ Home End', 'Move the highlight'],
        ['Letters', 'Jump to the first row that starts with them'],
        ['Enter, Space', 'Pick the row, or open its submenu'],
        ['→ / ←', 'Open the submenu / close it'],
        ['Esc', 'Close one level'],
        ['Tab', 'Close all of it'],
      ]}
    />
  );
}
