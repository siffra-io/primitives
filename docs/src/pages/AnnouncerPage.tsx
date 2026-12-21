import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { AnnouncerStage } from '../stages/AnnouncerStage.tsx';
import { CopyLink, ResultCount } from '../stages/AnnouncerExamples.tsx';

export function AnnouncerPage() {
  return (
    <Template
      path="announcer"
      lede="Says something to a screen reader without moving focus. Polite messages wait their turn, an assertive one cuts in, and the same message twice in a row is said once. The bubble shows exactly what is heard."
      stage={
        <Stage
          colour="stage"
          try={{
            Mouse: 'Delete 3 rows · Save · Save again at once · Fail to save',
            Touch: 'tap the buttons quickly: polite ones queue',
            Keyboard: 'Tab to a button · Enter · Enter',
          }}
          states={['data-shown', 'data-assertive']}
          demo={(kit) => <AnnouncerStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="A press whose result is out of sight">
            <CopyLink />
          </Example>
          <Example title="A count that follows typing">
            <ResultCount />
          </Example>
        </>
      }
      usage={`import { announce } from '@handle/core';\n\nannounce('3 rows deleted.');\nannounce('Couldn’t save: you’re offline.', { politeness: 'assertive' });`}
      options={[
        [
          'politeness',
          '"polite" | "assertive"',
          '"polite"',
          'Polite waits its turn; assertive cuts in (errors, what can’t wait)',
        ],
      ]}
      more={
        <RefTable
          head={['Also', 'Answers', '', 'What it does']}
          rows={[
            ['onAnnounce(fn)', 'stop()', '', 'Hears each message as it is said'],
            ['announcementsWaiting()', 'number', '', 'Polite messages in the queue'],
            ['clearAnnouncements()', '–', '', 'Drops the queue and empties the regions'],
          ]}
        />
      }
      attributes={[
        ['aria-live="polite", role="status"', 'The polite region, made once, hidden from the eye'],
        ['aria-live="assertive", role="alert"', 'The assertive region'],
        ['data-announcer', '"polite" or "assertive", on each region'],
      ]}
      keys={[['–', 'Nothing to press: it only speaks']]}
    />
  );
}
