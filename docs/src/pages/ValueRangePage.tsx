import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { ValueRangeStage } from '../stages/ValueRangeStage.tsx';
import { Fine, Stepper, Vertical } from '../stages/ValueRangeExamples.tsx';

export function ValueRangePage() {
  return (
    <Template
      path="value-range"
      lede="A number between two ends. Press the track and the knob jumps there and keeps following; keys step, Shift ten times as far. Values snap to a step, and past an end the pointer pulls a little so the end is felt."
      stage={
        <Stage
          colour="green"
          try={{
            Mouse: 'press the track and drag · drag past an end · Esc mid-drag',
            Touch: 'tap the track · drag the knob',
            Keyboard: 'Tab to the knob · ← → · Shift → · Home · End · Page Up',
          }}
          states={['data-dragging', 'data-move']}
          demo={(kit) => <ValueRangeStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="A stepper on the same stepping">
            <Stepper />
          </Example>
          <Example title="Upright">
            <Vertical />
          </Example>
          <Example title="Fine steps, 0 to 1 by 0.05">
            <Fine />
          </Example>
        </>
      }
      usage={`import { createValueRange } from '@handle/core/solid';\n\nconst range = createValueRange(() => ({ min: 0, max: 100, value: v(), onChange: setV }));\n\n<div ref={range.track}><span ref={range.knob} aria-label="Volume" /></div>`}
      options={[
        ['min, max', 'number', '–', 'The ends'],
        ['step', 'number', '1', 'The smallest move; values snap to it from min'],
        ['page', 'number', 'a tenth', 'Page Up and Page Down'],
        ['value', 'number', '–', 'Yours to keep; a change shows until you pass a new one'],
        ['defaultValue', 'number', 'min', 'Its first value, when it keeps its own'],
        ['orientation', '"horizontal" | "vertical"', '"horizontal"', 'Which way it runs; up is more'],
        ['valueText', 'fn(n) → string', 'the number', 'What a screen reader says'],
        ['onInput', 'fn(n, move)', '–', 'Every value shown while moving, with the pull past an end'],
        ['onChange', 'fn(n)', '–', 'A value kept: on release, or at once for a key'],
        ['onCancel', 'fn(n)', '–', 'A drag put back by Esc'],
        ['disabled', 'boolean', 'false', 'No presses, no keys, out of the tab order'],
      ]}
      more={
        <RefTable
          head={['Also', 'Answers', '', 'What it does']}
          rows={[
            ['snapValue(n, bounds)', 'number', '', 'Inside the ends and on a step, no float dust'],
            ['stepValue(n, key, shift, bounds)', 'number | null', '', 'Where a key moves it'],
            [
              'stepFrom(n, key, shift, { step, min, max, places })',
              'number | null',
              '',
              'A number field: steps from the value, keeps its places, ends optional',
            ],
            ['shareOf(n, bounds)', '0 to 1', '', 'How far along it sits'],
          ]}
        />
      }
      attributes={[
        ['role="slider", aria-valuenow / min / max / text', 'On the knob'],
        ['data-dragging', 'On the knob and the track while a pointer drags'],
        ['--range-share, --range-over', 'On the track: 0 to 1, and the pull past an end in px (at most 4)'],
        ['data-disabled', 'On the track'],
      ]}
      keys={[
        ['← → ↑ ↓', 'One step; Shift ten'],
        ['Page Up, Page Down', 'A page'],
        ['Home, End', 'The ends'],
        ['Esc', 'Mid-drag: puts it back'],
      ]}
    />
  );
}
