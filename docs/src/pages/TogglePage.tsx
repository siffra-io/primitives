import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { ToggleStage } from '../stages/ToggleStage.tsx';
import { Faq, NativeCheckbox, ToolbarToggle } from '../stages/ToggleExamples.tsx';

export function TogglePage() {
  return (
    <Template
      path="toggle"
      lede="Pressed to flip. A checkbox (on, off or mixed), a switch, a toggle button, or a disclosure that opens a panel. One press from anything, and the state goes out as ARIA and as data-state."
      stage={
        <Stage
          colour="orange"
          try={{
            Mouse: 'flip Bluetooth: All goes on · flip All · open Advanced',
            Touch: 'tap the switches · tap All',
            Keyboard: 'Tab to a switch · Space · Tab to All · Space',
          }}
          states={['data-state', 'data-pressed', 'data-focus-visible']}
          demo={(kit) => <ToggleStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Toggle buttons">
            <ToolbarToggle />
          </Example>
          <Example title="A native checkbox, mixed">
            <NativeCheckbox />
          </Example>
          <Example title="Disclosure">
            <Faq />
          </Example>
        </>
      }
      usage={`import { createToggle } from '@handle/core/solid';\n\n<button ref={createToggle(() => ({ kind: 'switch', checked: on(), onChange: setOn }))}>Wi-Fi</button>`}
      options={[
        ['kind', '"checkbox" | "switch" | "button" | "disclosure"', '"checkbox"', 'Its role and ARIA state'],
        ['checked', 'boolean | "mixed"', '–', 'Yours to keep; leave out to let it keep its own'],
        ['defaultChecked', 'boolean | "mixed"', 'false', 'Its first state, when it keeps its own'],
        ['onChange', 'fn(next, press)', '–', 'A press asks for next: on from mixed'],
        ['controls', 'fn → element', '–', 'A disclosure’s panel'],
        ['disabled', 'boolean', 'false', 'Pressing does nothing'],
      ]}
      more={
        <RefTable
          head={['Also', 'Answers', '', 'What it does']}
          rows={[['mixedOf(children)', 'boolean | "mixed"', '', 'A parent’s state from its children’s']]}
        />
      }
      attributes={[
        ['data-state', '"on", "off" or "mixed"; a disclosure’s "open" or "closed", on its panel too'],
        ['aria-checked / aria-pressed / aria-expanded', 'As its kind says'],
        ['data-pressed, data-hovered, data-focus-visible', 'From Pressable'],
      ]}
      keys={[['Space, Enter', 'Flips it']]}
    />
  );
}
