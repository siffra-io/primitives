import { Stage } from '../site/Stage.tsx';
import { Example, Template } from '../site/Template.tsx';
import { ComboDemo } from '../stages/ComboDemo.tsx';

export function ComboboxPage() {
  return (
    <Template
      path="combobox"
      lede="Type to filter; the matches go bold. ↓ walks the list while the text field keeps focus. Enter or a click picks: here each pick becomes a chip. Esc clears the text, then closes the list, and a screen reader hears the count once."
      stage={
        <Stage
          colour="yellow"
          try={{
            Mouse: 'type “ba” · move over the list · click Bay leaf · × on a chip',
            Touch: 'type · tap a herb · tap a chip to take it off',
            Keyboard: 'type “ba” · ↓ ↓ · Enter · Esc · Esc',
          }}
          states={['data-highlighted', 'aria-expanded', 'data-picked']}
          demo={(kit) => <ComboDemo kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Made of">
            <p>
              Search field gives the query and Esc clears first; List keys walks the choices; Announcer says the count
              once typing pauses: “3 results”.
            </p>
          </Example>
          <Example title="Motion">
            <p>
              The list opens 120 ms with a fade and an 8 px rise (settle). Rows that stop matching collapse (120 ms,
              exit). The highlight glides (80 ms). A pick’s chip grows in (160 ms, settle); a removed one shrinks and
              fades (120 ms, exit).
            </p>
          </Example>
        </>
      }
      usage={`import { combobox } from '@handle/core';\n\nconst c = combobox(input, list, {\n  items: () => [...list.children],\n  onPick: (i) => choose(i),\n});`}
      options={[
        ['items', 'fn → elements', '–', 'The choices shown now'],
        ['open', 'boolean', 'true', 'Whether the list is open'],
        ['onPick', 'fn(i, how)', '–', 'A pick key on the highlight, or a click'],
        ['pickKeys', 'keys', '["Enter"]', 'Which keys pick (a formula’s list: Tab)'],
        ['onEscape', 'fn()', '–', 'Esc while open; without it, Esc is not the combobox’s'],
        ['disabled', 'fn(item, i)', 'aria-disabled', 'Choices passed over'],
        ['wrap', 'boolean', 'true', '↑ from the first goes to the last'],
        ['onHighlight', 'fn(i)', '–', 'The highlight moved'],
      ]}
      attributes={[
        ['role="combobox", aria-controls, aria-expanded', 'On the text field'],
        ['aria-activedescendant', 'On the text field, naming the highlighted choice'],
        ['role="listbox", role="option"', 'On the list and its choices'],
        ['aria-selected, data-highlighted', 'On the highlighted choice'],
      ]}
      keys={[
        ['↓ ↑', 'Move the highlight, wrapping; focus stays in the field'],
        ['Enter', 'Pick the highlighted choice'],
        ['Esc', 'With a Search field: clear the text, then close'],
      ]}
    />
  );
}
