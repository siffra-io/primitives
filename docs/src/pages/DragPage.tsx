import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { DragStage } from '../stages/DragStage.tsx';
import { DropTarget, OneAxis, Sortable } from '../stages/DragExamples.tsx';

export function DragPage() {
  return (
    <Template
      path="drag"
      lede="Moves only after 3 px of travel. Holds the pointer. Esc puts it back. Auto-scrolls at the edge. One end when you let go."
      stage={
        <Stage
          try={{
            Mouse: 'drag a card · press Esc halfway · flick one · drop one on the slot',
            Touch: 'drag a card with a finger · flick it',
            Keyboard: 'Tab to a card · the arrows nudge it (the demo’s keys)',
          }}
          states={['data-dragging']}
          demo={(kit) => <DragStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Sortable list">
            <Sortable />
          </Example>
          <Example title="Drop onto a target">
            <DropTarget />
          </Example>
          <Example title="Locked to one axis">
            <OneAxis />
          </Example>
        </>
      }
      usage={`import { createDraggable } from '@handle/core/solid';\n\nconst { ref } = createDraggable(() => ({ onMove: (p) => follow(p.dx, p.dy), onEnd: save, onCancel: putBack }));\n<div ref={ref}>Card</div>`}
      options={[
        ['threshold', 'number', '3', 'Travel before a drag starts'],
        ['axis', '"x" | "y"', 'both', 'Lock movement to one way'],
        ['canStart', 'fn(event) → boolean', '–', 'Refuse a press'],
        ['onClick', 'fn(point)', '–', 'Let go before it travelled'],
        ['onStart / onMove', 'fn(point)', '–', 'It started; every move and every frame of auto-scroll'],
        ['onEnd', 'fn(point)', '–', 'Let go after the start: once'],
        ['onCancel', 'fn(point)', '–', 'Esc, a lost pointer or cancel(): put back'],
        ['scroll', 'fn → element', '–', 'The container that scrolls near its edges'],
        ['scrollEdge', 'number', '32', 'Px from its edge where scrolling begins'],
        ['scrollBy', 'fn(dx, dy) → boolean', '–', 'Pans a view that scrolls itself'],
      ]}
      more={
        <RefTable
          head={['A point says', 'Type', '', 'What it is']}
          rows={[
            ['x, y', 'number', '', 'The pointer now, in window px'],
            ['dx, dy', 'number', '', 'How far since the press'],
            ['scrolled', '{ x, y }', '', 'How far the container scrolled since the press'],
            ['modifiers', '{ extend, add, alt }', '', 'Shift, Ctrl (⌘ on a Mac), Alt'],
          ]}
        />
      }
      attributes={[['data-dragging', 'Past the threshold, until let go or Esc']]}
      keys={[['Esc', 'Cancels: onCancel, and the key goes no further']]}
    />
  );
}
