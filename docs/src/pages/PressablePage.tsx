import { Stage } from '../site/Stage.tsx';
import { Example, Template } from '../site/Template.tsx';
import { PressableStage } from '../stages/PressableStage.tsx';
import { KeepFocus, LinkAndDisabled, WholeCard } from '../stages/SmallExamples.tsx';

export function PressablePage() {
  return (
    <Template
      path="pressable"
      lede="One press from a mouse, a pen, touch, the keyboard or a screen reader. Slide off and it lets go; slide back and it presses again. Hover never sticks after a tap."
      stage={
        <Stage
          try={{
            Mouse: 'hold the pill · slide off and back on · let go',
            Touch: 'hold the pill · slide your finger off and back · lift',
            Keyboard: 'Tab to the pill · hold Space · let go',
          }}
          states={['data-hovered', 'data-pressed', 'data-focus-visible', 'data-disabled']}
          demo={(kit) => <PressableStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Disabled, then not">
            <LinkAndDisabled />
          </Example>
          <Example title="Keeps the caret">
            <KeepFocus />
          </Example>
          <Example title="Anything can be pressed">
            <WholeCard />
          </Example>
        </>
      }
      usage={`import { createPressable } from '@handle/core/solid';\n\n<button ref={createPressable(() => ({ onPress: save, disabled: busy() }))}>Save</button>`}
      options={[
        ['onPress', 'fn(press)', '–', 'A whole press. Without it, a button keeps its own click from the keyboard.'],
        ['onPressStart', 'fn(press)', '–', 'The pressed look came on.'],
        ['onPressEnd', 'fn(press)', '–', 'The press ended, whether it pressed or not.'],
        ['onHoverChange', 'fn(hovered)', '–', 'The pointer came onto it or left it (never touch).'],
        ['disabled', 'boolean', 'false', 'It cannot be pressed now.'],
        ['keepFocus', 'boolean', 'false', 'A press leaves keyboard focus where it was.'],
      ]}
      attributes={[
        ['data-hovered', 'A mouse or pen is over it'],
        ['data-pressed', 'Held, with the holding pointer over it'],
        ['data-focus-visible', 'It has focus that came from the keyboard'],
        ['data-disabled', 'It is disabled (with aria-disabled)'],
      ]}
      keys={[
        ['Space', 'Held shows pressed; let go presses. The page does not scroll'],
        ['Enter', 'The same, except on a link, which follows itself'],
        ['Ctrl, Alt or ⌘ with them', 'Not a press: left to the app'],
      ]}
    />
  );
}
