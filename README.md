# @siffralabs/primitives

Behaviour without looks. Each primitive owns how people use one kind of thing, with a mouse, a pen, touch and
the keyboard, and tells your styles what state it is in through `data-*` attributes and ARIA. The look, the
words and what an action means stay yours.

- The core is plain DOM and TypeScript, with no framework and no dependencies.
- Thin bindings for Solid are in `/solid`; each one makes a `ref`.
- Every primitive is tested once, here, for every state, key and option.

## Install

Not on npm yet. Until it is, take it from git, pinned to a tag:

```json
{ "dependencies": { "@siffralabs/primitives": "git+https://github.com/siffra-io/primitives.git#v0.1.0" } }
```

The package ships TypeScript source (`src/index.ts`, `src/solid/index.ts`); a bundler such as Vite or esbuild
compiles it. The Solid bindings need `solid-js` 2.0.

## Pressable

A control that is pressed: hover, pressed, focus-visible and disabled, and one press from a mouse, pen, touch,
the keyboard or a screen reader, whatever the element is.

```ts
import { pressable } from '@siffralabs/primitives';

const handle = pressable(document.querySelector('#save')!, {
  onPress: (press) => save(press.modifiers.add),
});
// Later: handle.update({ disabled: true }); handle.dispose();
```

```css
.button[data-hovered] {
  background: var(--hover);
}
.button[data-pressed] {
  transform: scale(0.96);
}
.button[data-focus-visible] {
  outline: 2px solid var(--focus);
}
.button[data-disabled] {
  opacity: 0.5;
}
```

With Solid:

```tsx
import { createPressable } from '@siffralabs/primitives/solid';

<button ref={createPressable(() => ({ onPress: save, disabled: busy() }))}>Save</button>;
```

## Canvas press

What a press means on a surface of many things: a canvas, a board, a document. You mark the things on it as
targets and say what a press, a double press and a menu press do on each. Canvas press owns the order every
press goes through: a text field or a button keeps its own press; keyboard focus stays where it was;
`intercept` may claim the press; `commit` finishes open work; then the innermost target hears it, and one that
answers `false` passes it outward.

```ts
import { canvasPress } from '@siffralabs/primitives';

const canvas = canvasPress({ commit: () => saveOpenEdit() });
const stop = canvas.attach(document.querySelector('#canvas')!);

for (const card of document.querySelectorAll<HTMLElement>('.card')) {
  canvas.target(card, {
    press: (p) => select(card, p.modifiers.extend ? 'range' : p.modifiers.add ? 'toggle' : 'only'),
    double: () => rename(card),
    menu: (p) => openMenu(card, p.x, p.y),
  });
}
```

With Solid:

```tsx
import { createCanvasPress } from '@siffralabs/primitives/solid';

const canvas = createCanvasPress({ commit: saveOpenEdit });

<div ref={canvas.surface}>
  <div ref={canvas.target({ press: select, double: rename, menu: openMenu })}>Card</div>
</div>;
```

## Drag

A press that travels. Until the pointer has gone `threshold` px it is still a click; past it the drag starts
and every move says how far it has come. Letting go ends it, and Escape or a lost pointer puts it back. With
`scroll`, holding near a container's edge scrolls it. Where things land and how they snap stay yours.

```ts
import { createDrag } from '@siffralabs/primitives';

const card = document.querySelector<HTMLElement>('.card')!;
const drag = createDrag({
  threshold: 3,
  scroll: () => document.querySelector('#field'),
  onMove: (p) => (card.style.translate = `${p.dx + p.scrolled.x}px ${p.dy + p.scrolled.y}px`),
  onEnd: (p) => save(p.dx + p.scrolled.x, p.dy + p.scrolled.y),
  onCancel: () => (card.style.translate = ''),
});
drag.attach(card);
```

```css
.card[data-dragging] {
  cursor: grabbing;
}
```

With Solid:

```tsx
import { createDraggable } from '@siffralabs/primitives/solid';

const { ref } = createDraggable(() => ({ onEnd: (p) => save(p.dx, p.dy) }));

<div ref={ref} class="card">
  Revenue
</div>;
```

## Layer

Something that opens over the page: a menu, a popover, a dialog. Open layers stack. A press outside or Escape
asks the right one to go (what that means is yours), and when it closes, focus goes back where it came from.

```ts
import { openLayer } from '@siffralabs/primitives';

const layer = openLayer({
  inside: () => [popover, button],
  onDismiss: (reason) => hide(),
  trapFocus: false,
});
// When it is hidden: layer.close();
```

With Solid:

```tsx
import { createLayer } from '@siffralabs/primitives/solid';

createLayer(() => ({ open: open(), inside: () => [popover], onDismiss: () => setOpen(false) }));
```

## Placement

Where a floating thing sits next to what opened it, inside the window. It flips to the other side, or the
other alignment, when there is no room, and shifts back inside what still crosses.

```ts
import { placeElement, followAnchor } from '@siffralabs/primitives';

// A context menu at the pointer: near the right edge it grows to the left.
placeElement(menu, { x: event.clientX, y: event.clientY });

// A popover under its button, kept there while the page scrolls.
const stop = followAnchor(popover, button, { side: 'bottom', align: 'end', offset: 8 });
```

```css
.popover[data-side='top'] {
  /* it flipped above */
}
```

## List keys

How the keyboard moves through a list or a grid: arrows follow the layout, Home and End jump, PageUp and
PageDown move a page, typing finds, and disabled items are passed over. The items take focus (roving: one Tab
stop), or focus stays where it is and the container names the active item (virtual).

```ts
import { listFocus } from '@siffralabs/primitives';

const keys = listFocus(list, { items: () => [...list.children] as HTMLElement[], layout: 'vertical' });
// keys.active(), keys.set(2), keys.dispose()
```

```css
.row[data-active] {
  background: var(--highlight);
}
```

For a list you draw yourself (rows under a field that keeps the caret), `listKeys` decides alone:

```ts
const keys = listKeys({ count: rows.length, label: (i) => rows[i].name });
const move = keys.move(event, highlighted); // { index, key, wrapped, skipped, blocked, typed } or null
```

A grid whose rows are uneven, or start mid-row, says where each item sits with `cell`; `flow` lets Left and
Right go on across rows. At an edge a move comes back `blocked` with its direction, so a calendar can turn the
month:

```ts
const keys = listKeys({
  count: days,
  layout: 'grid',
  flow: true,
  cell: (i) => ({ row: ((i + lead) / 7) | 0, col: (i + lead) % 7 }),
});
const move = keys.move(event, day);
if (move?.blocked) turnMonth(move.key); // 'previous' | 'next' | 'up' | 'down'
```

With Solid:

```tsx
const keys = createListFocus(() => ({ items: () => rows, layout: 'grid', columns: 7 }));

<div ref={keys.ref} role="grid">
  …
</div>;
```

## Search field

A field that filters as you type. It tells you the query (never mid-composition, so IME works); Escape clears
the text first and asks to close only once it is empty; Down dives into the results. `matchParts` splits a
label around the match, for drawing it bold.

```ts
import { matchParts, searchField } from '@siffralabs/primitives';

searchField(input, { onSearch: show, onEscape: close, onDive: () => list.focus() });
matchParts('Banana', 'ban'); // ['', 'Ban', 'ana']
```

```css
.search[data-empty] + .clear {
  display: none;
}
```

With Solid:

```tsx
const search = createSearchField(() => ({ onSearch: setQuery }));

<input ref={search.ref} />;
```

## Docs

`docs/` is the docs site: one page per primitive, a demo to play with, then its options, attributes and keys.
Run it with `pnpm docs`; `pnpm docs:check` runs its Playwright checks against the built site. Once the repo is
public, it is published on GitHub Pages.

## Development

```sh
pnpm install
pnpm exec playwright install chromium   # once: the tests run in a real browser
pnpm check                              # type check, lint, tests
pnpm docs:check                         # the docs site's checks
```

## License

MIT, see `LICENSE`.
