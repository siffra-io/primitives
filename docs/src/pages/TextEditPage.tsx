import { Stage } from '../site/Stage.tsx';
import { Example, Template } from '../site/Template.tsx';
import { OpenAtX, OpenSelected, OpenWays, TextEditStage } from '../stages/TextEditStage.tsx';

export function TextEditPage() {
  return (
    <Template
      path="text-edit"
      lede="A value edited in place, in a real text field, so the caret, selection, undo and IME are the browser’s. Typing replaces the value, a press puts the caret where it landed, F2 selects it all. Enter and Tab save, Esc cancels, and a save can be refused with a reason."
      stage={
        <Stage
          colour="pink"
          modes={['Mouse', 'Keyboard', 'IME (日本語)']}
          try={{
            Mouse: 'press a cell, press it again inside a word · double press · press outside',
            Keyboard: 'type on a cell · F2 · Enter, Tab, Esc · type “abc” in Units',
            'IME (日本語)': 'switch to a Japanese input, type in a cell: Enter confirms the text, it does not save',
          }}
          states={['data-editing', 'data-dirty', 'data-refused', 'data-composing']}
          demo={(kit) => <TextEditStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Open by typing">
            <OpenWays />
          </Example>
          <Example title="Open by a press at x">
            <OpenAtX />
          </Example>
          <Example title="Open selected (F2, double press)">
            <OpenSelected />
          </Example>
        </>
      }
      usage={`import { textEdit } from '@handle/core';\n\nconst edit = textEdit({ field: () => input });\n// on a key over the cell:\nedit.open({ original: cell.text, save: check, done: moveOn }, 'replace');`}
      options={[
        ['field', 'fn → input | textarea', '–', 'The real text field (it may change between edits)'],
        ['listen', 'boolean', 'true', 'False: hand over keys and typing with key() and typed()'],
        ['onKey', 'fn(event, target)', '–', 'A key before Enter, Tab and Esc; true when yours'],
        ['prepare', 'fn(text, target)', '–', 'The text as it will be saved'],
        ['onOpen', 'fn(field, target)', '–', 'Fit the field over its value before it takes focus'],
        ['onInput', 'fn(text, target, event)', '–', 'The draft changed'],
        ['onRefused', 'fn(reason | null)', '–', 'A save was refused, or the refusal is over'],
      ]}
      attributes={[
        ['data-editing', 'On the field while an edit is open'],
        ['data-dirty', 'Its text differs from the value'],
        ['data-refused', 'A save was refused; until the text changes'],
        ['data-composing', 'An IME is composing'],
      ]}
      keys={[
        ['Enter / Shift+Enter', 'Save and move on / back (with lines: a new line)'],
        ['Tab / Shift+Tab', 'Save and move on / back'],
        ['Esc', 'Cancel: the old value is back (with lines: save)'],
        ['Arrows', 'After typing: save and move on; after a press or F2: the caret'],
        ['F2', 'The arrows are the caret’s'],
      ]}
    />
  );
}
