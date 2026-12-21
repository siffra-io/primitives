import { Stage } from '../site/Stage.tsx';
import { Example, RefTable, Template } from '../site/Template.tsx';
import { SearchStage } from '../stages/SearchStage.tsx';
import { ClearMark, Composing, FilterAndLeave } from '../stages/SearchExamples.tsx';

export function SearchFieldPage() {
  return (
    <Template
      path="search-field"
      lede="A field that filters as you type. It says what was typed, never mid-word in Japanese or Chinese input. Esc clears the text first and closes only once it is empty; Down dives into the results."
      stage={
        <Stage
          colour="yellow"
          try={{
            Mouse: 'click the field and type “ban” · Esc · Esc again',
            Touch: 'tap the field and type · clear it',
            Keyboard: 'type “berry” · ↓ into the list · ↓ ↑ · Enter · Esc · Esc',
          }}
          states={['data-empty', 'data-active']}
          demo={(kit) => <SearchStage kit={kit} />}
        />
      }
      examples={
        <>
          <Example title="Clear mark, the caret stays">
            <ClearMark />
          </Example>
          <Example title="Esc clears and leaves">
            <FilterAndLeave />
          </Example>
          <Example title="Japanese input">
            <Composing />
          </Example>
        </>
      }
      usage={`import { createSearchField } from '@handle/core/solid';\n\nconst search = createSearchField(() => ({ onSearch: setQuery, onEscape: close, onDive: () => list.focus() }));\n\n<input ref={search.ref} />`}
      options={[
        ['onSearch', 'fn(query)', '–', 'The text changed; never mid-composition'],
        [
          'escape',
          '"clear-first" | "clear" | "pass"',
          '"clear-first"',
          'Clear, then close; both at once; or not the field’s',
        ],
        ['onEscape', 'fn()', '–', 'Esc on an empty field: leave or close'],
        ['onDive', 'fn()', '–', 'Down: into the results'],
        ['onSubmit', 'fn(query)', '–', 'Enter'],
      ]}
      more={
        <RefTable
          head={['Also', 'Answers', '', 'What it does']}
          rows={[
            ['clear()', '–', '', 'Empties it and says so; focus stays'],
            ['matchParts(label, query)', '[before, match, after] | null', '', 'For drawing the match bold'],
          ]}
        />
      }
      attributes={[['data-empty', 'The field holds no text']]}
      keys={[
        ['Esc', 'Clears the text; on an empty field, asks to close (escape: "clear-first")'],
        ['↓', 'Into the results, with onDive'],
        ['Enter', 'Submits, with onSubmit'],
      ]}
    />
  );
}
