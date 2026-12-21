import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { LayerStage } from '../stages/LayerStage.tsx';
import { EscapeFirst, Popover, TrappedDialog } from '../stages/SmallExamples.tsx';

export function LayerPage() {
  return (
    <Template
      path="layer"
      lede="Open layers stack. A press outside closes only the top one. Esc closes one at a time. Focus walks back to what opened each."
      stage={
        <Stage
          try={{
            Mouse: 'open three cards · click outside · open again and press Esc',
            Touch: 'open three cards · tap outside the top one',
            Keyboard: 'Tab to Open · Enter · Tab stays inside · Esc walks back',
          }}
          states={['aria-expanded']}
          demo={(kit) => <LayerStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Popover with its button">
            <Popover />
          </Example>
          <Example title="Dialog that keeps Tab">
            <TrappedDialog />
          </Example>
          <Example title="A field takes Esc first">
            <EscapeFirst />
          </Example>
        </>
      }
      usage={`import { createLayer } from '@handle/core/solid';\n\ncreateLayer(() => ({ open: open(), inside: () => [popover, button], onDismiss: () => setOpen(false) }));`}
      options={[
        ['open', 'boolean', '–', 'Solid: open while true; closing returns focus'],
        ['inside', 'fn → elements', '–', 'What is the layer: a press there is not outside'],
        ['onDismiss', 'fn(reason, event)', '–', '"outside" or "escape": asked to go'],
        ['origin', 'element', 'focused now', 'Where focus returns'],
        ['trapFocus', 'boolean', 'false', 'Tab and Shift+Tab go round the layer'],
      ]}
      more={
        <RefTable
          head={['Also', 'Type', '', 'What it does']}
          rows={[
            ['openLayer(options)', 'fn → layer', '', 'The core call: close(), top, origin, update()'],
            ['layerHasFocus()', 'fn → boolean', '', 'Whether an open layer holds focus'],
          ]}
        />
      }
      attributes={[]}
      keys={[
        ['Esc', 'Asks the top layer to go, unless something inside took it'],
        ['Tab, Shift+Tab', 'With trapFocus, round the layer'],
      ]}
    />
  );
}
