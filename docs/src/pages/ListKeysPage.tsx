import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { ListKeysStage } from '../stages/ListKeysStage.tsx';
import { Month, Swatches, Toolbar, UnderAField } from '../stages/ListKeysExamples.tsx';

export function ListKeysPage() {
  return (
    <Template
      path="list-keys"
      lede="How the keyboard moves through a list or a grid. Arrows follow the layout, Home and End jump, typing finds, disabled items are passed over. The items take focus, or focus stays where it is and the list names the active one."
      stage={
        <Stage
          colour="stage"
          try={{
            Mouse: 'click Banana, then use the keys · click a month',
            Touch: 'tap an item, then use a keyboard',
            Keyboard: 'Tab into the list · ↓ past Cherry · type “bl” · End · Tab to the months · ← ↑ → ↓',
          }}
          states={['data-active', 'data-bump', 'data-wrapped']}
          demo={(kit) => <ListKeysStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Toolbar, one Tab stop">
            <Toolbar />
          </Example>
          <Example title="Rows under a field">
            <UnderAField />
          </Example>
          <Example title="A grid of swatches">
            <Swatches />
          </Example>
          <Example title="A month: rows start mid-week, the edge turns the page">
            <Month />
          </Example>
        </>
      }
      usage={`import { createListFocus } from '@handle/core/solid';\n\nconst keys = createListFocus(() => ({ items: () => rows, layout: 'vertical' }));\n\n<div ref={keys.ref} role="listbox">…</div>`}
      options={[
        ['items', 'fn → elements', '–', 'The items, in order'],
        ['layout', '"vertical" | "horizontal" | "both" | "grid"', '"vertical"', 'Which arrows move'],
        ['columns', 'number', '1', 'Items in a row, for a grid'],
        ['cell', 'fn(i) → { row, col }', '–', 'Where each item sits, for uneven rows'],
        ['flow', 'boolean', 'false', 'Left and Right go on across rows'],
        ['focus', '"roving" | "virtual"', '"roving"', 'Items take focus, or focus stays put'],
        ['wrap', 'boolean', 'list true, grid false', 'Past an end comes the other'],
        ['page', 'number', 'list 10, grid off', 'How far PageUp and PageDown move'],
        ['disabled', 'fn(item, i) → boolean', 'disabled, aria-disabled', 'Items the keys pass over'],
        ['label', 'fn(item, i) → string | false', 'its text', 'Words typing finds; false turns it off'],
        ['typeaheadFor', 'number', '1000', 'Ms the typed letters are kept'],
        ['onMove', 'fn(index, move)', '–', 'The active item changed'],
        ['onBlocked', 'fn(move)', '–', 'A key went nowhere: at an edge (page on), or nothing typed matched'],
      ]}
      more={
        <RefTable
          head={['Also', 'Answers', '', 'What it does']}
          rows={[
            [
              'listKeys(options)',
              '{ move(event, from), typed(), clear() }',
              '',
              'The decision alone, for a list you draw',
            ],
            ['move', '{ index, key, wrapped, skipped, blocked, typed }', '', 'Where a key goes, and how'],
          ]}
        />
      }
      attributes={[
        ['data-active', 'The active item'],
        ['tabindex', 'Roving: 0 on the active item only, so the list is one Tab stop'],
        ['aria-activedescendant', 'Virtual: on the container, the active item’s id'],
      ]}
      keys={[
        ['↑ ↓ / ← →', 'The previous or next item, as the layout says; disabled ones passed over'],
        ['Home, End', 'The first or last item; in a grid the row’s, with Ctrl the grid’s'],
        ['PageUp, PageDown', 'A page back or on'],
        ['Letters', 'The next item starting with what was typed in the last second'],
      ]}
    />
  );
}
