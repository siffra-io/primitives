import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { PlacementStage } from '../stages/PlacementStage.tsx';
import { Above, ContextMenu, Submenu } from '../stages/SmallExamples.tsx';

export function PlacementPage() {
  return (
    <Template
      path="placement"
      lede="Sits next to what opened it. Flips side when there is no room. Shifts back inside what still crosses. Grows out of the corner nearest its anchor."
      stage={
        <Stage
          try={{
            Mouse: 'drag the button to an edge of the frame · scroll the frame',
            Touch: 'drag the button · pan the frame',
            Keyboard: 'scroll the frame with the arrows once it has focus',
          }}
          states={['data-side', 'data-dragging']}
          demo={(kit) => <PlacementStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Context menu at the pointer">
            <ContextMenu />
          </Example>
          <Example title="Tooltip above">
            <Above />
          </Example>
          <Example title="Submenu beside its row">
            <Submenu />
          </Example>
        </>
      }
      usage={`import { placeElement, followAnchor } from '@handle/core';\n\nplaceElement(menu, { x: event.clientX, y: event.clientY });\nconst stop = followAnchor(popover, button, { side: 'bottom', align: 'end', offset: 8 });`}
      options={[
        ['side', '"top" | "bottom" | "left" | "right"', '"bottom"', 'Which side of the anchor'],
        ['align', '"start" | "center" | "end"', '"start"', 'Along that side'],
        ['offset', 'number', '0', 'Px from the anchor; negative overlaps'],
        ['crossOffset', 'number', '0', 'Px along the side, after aligning'],
        ['margin', 'number', '8', 'How far it stays inside the bounds'],
        ['flip', 'boolean', 'true', 'Change side or alignment to fit'],
        ['flipAlign', 'boolean', 'as flip', 'Change alignment to fit; false only shifts'],
        ['shift', 'boolean', 'true', 'Push it back inside'],
        ['bounds', 'box', 'the window', 'What it stays inside'],
      ]}
      more={
        <RefTable
          head={['Function', 'Answers', '', 'What it does']}
          rows={[
            ['place(anchor, size, options)', '{ x, y, side, align, origin }', '', 'Works out a place'],
            ['placeElement(el, anchor, options)', 'the same', '', 'Moves a fixed element there'],
            ['followAnchor(el, anchor, options)', 'stop()', '', 'Places it again on scroll and resize'],
          ]}
        />
      }
      attributes={[
        ['data-side', 'The side it ended on, after any flip (placeElement)'],
        ['data-align', 'The alignment it ended on'],
      ]}
      keys={[]}
    />
  );
}
