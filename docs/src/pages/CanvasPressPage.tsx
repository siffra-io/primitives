import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { CanvasStage } from '../stages/CanvasStage.tsx';
import { OwnsPress, Pointing, SurfaceMenu } from '../stages/SmallExamples.tsx';

export function CanvasPressPage() {
  return (
    <Template
      path="canvas-press"
      lede="What a press means on a surface of many things. The open edit saves first. Shift extends, Ctrl adds, a double press opens, a right press asks for a menu. Fields and buttons keep their own presses."
      stage={
        <Stage
          try={{
            Mouse: 'click a cell · Shift-click · Ctrl-click · double-click · right-click',
            Touch: 'tap a cell · double tap to edit · long press is the browser’s',
            Keyboard: 'Tab into the grid · Shift+F10 or the menu key opens the menu',
          }}
          states={['aria-selected']}
          demo={(kit) => <CanvasStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="A field keeps its press">
            <OwnsPress />
          </Example>
          <Example title="Menu press on the surface">
            <SurfaceMenu />
          </Example>
          <Example title="Intercept: pointing">
            <Pointing />
          </Example>
        </>
      }
      usage={`import { createCanvasPress } from '@handle/core/solid';\n\nconst canvas = createCanvasPress({ commit: saveOpenEdit });\n<div ref={canvas.surface}>\n  <div ref={canvas.target({ press: select, double: rename, menu: openMenu })}>Card</div>\n</div>`}
      options={[
        ['intercept', 'fn(press) → boolean', '–', 'Asked first, for every kind. True claims the press'],
        ['commit', 'fn(press)', '–', 'Finishes open work before a press or a menu press acts'],
        ['ownsPress', 'selector', 'fields, buttons, links', 'What keeps its own presses'],
        ['ownsMenu', 'selector', 'as ownsPress', 'What keeps its own menu press'],
        ['platform', '"mac" | "other"', 'this computer', 'Whose modifier conventions'],
      ]}
      more={
        <RefTable
          head={['On a target', 'Type', 'Default', 'What it does']}
          rows={[
            ['press', 'fn(press)', '–', 'The main button went down on it'],
            ['double', 'fn(press)', '–', 'A double press'],
            ['menu', 'fn(press)', '–', 'Second button, Control-press on a Mac, menu key, Shift+F10'],
            ['focus', '"keep" | "take"', '"keep"', 'Whether a press moves keyboard focus here'],
            ['keepsWork', 'boolean', 'false', 'A press here does not finish the open work'],
          ]}
        />
      }
      attributes={[['data-owns-press', 'On anything inside a target that handles its own presses']]}
      keys={[
        ['Shift + press', 'extend'],
        ['Ctrl + press (⌘ on a Mac)', 'add'],
        ['Menu key, Shift+F10', 'menu on the focused target'],
      ]}
    />
  );
}
