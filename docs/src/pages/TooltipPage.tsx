import { Stage } from '../site/Stage.tsx';
import { Example, Template } from '../site/Template.tsx';
import { TooltipStage } from '../stages/TooltipStage.tsx';
import { Described, SharedTip } from '../stages/TooltipExamples.tsx';

export function TooltipPage() {
  return (
    <Template
      path="tooltip"
      lede="A short line that names a control. The first waits half a second; after that, moving along a row swaps tips at once. A press or Escape hides it, touch shows none, and a disabled control still gets its tip."
      stage={
        <Stage
          colour="ink"
          try={{
            Mouse: 'rest on a button · slide to the next · press · Esc',
            Touch: 'tips stay away on touch: the label is on the button',
            Keyboard: 'Tab along the row · Esc',
          }}
          states={['data-state', 'data-instant', 'data-disabled']}
          demo={(kit) => <TooltipStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="One tip for a toolbar, above, with the keys">
            <SharedTip />
          </Example>
          <Example title="A tip that adds to the name">
            <Described />
          </Example>
        </>
      }
      usage={`import { createTooltip } from '@handle/core/solid';\n\nlet tip;\n<button ref={createTooltip(() => ({ tip: () => tip }))} aria-label="Copy link">…</button>\n<span ref={tip} class="tip">Copy link</span>`}
      options={[
        ['tip', 'fn → element', '–', 'The tip you draw; position: fixed at the top left'],
        ['delay', 'ms', '500', 'Before the first tip shows'],
        ['warm', 'ms', '800', 'After a tip hides, the next still shows at once'],
        ['side, align', 'Placement', '"bottom", "center"', 'Where it sits'],
        ['offset', 'px', '8', 'From the control'],
        ['place', 'boolean', 'true', 'False: your CSS places it'],
        ['describe', 'boolean', 'true', 'False when it only repeats the label (no aria-describedby)'],
        ['onShow', 'fn(tip)', '–', 'Set the text here when one tip serves many'],
        ['onHide', 'fn()', '–', 'It hid'],
        ['disabled', 'boolean', 'false', 'No tip now'],
      ]}
      attributes={[
        ['role="tooltip", an id', 'On the tip'],
        ['aria-describedby', 'On the control, naming the tip (unless describe is false)'],
        ['data-state', '"open" or "closed", on the tip'],
        ['data-instant', 'On the tip when it swapped in, or out, without waiting: draw no fade'],
        ['data-side, data-align', 'On the tip, after any flip'],
      ]}
      keys={[
        ['Tab', 'Keyboard focus shows the tip, after the wait'],
        ['Esc', 'Hides it, and still reaches a menu around it'],
      ]}
    />
  );
}
