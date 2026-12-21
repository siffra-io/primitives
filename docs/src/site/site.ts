/** The site's name, package and licence line. The name is a placeholder until one is picked. */
export const SITE = {
  name: 'Handle',
  install: 'npm i @siffralabs/primitives',
  licence: 'MIT',
  /** Where the GitHub pill goes. */
  github: 'https://github.com/siffra-io/primitives' as string | null,
} as const;

/** The twelve primitives in the order of the toy box, with the colour of each one's card. */
export const PRIMITIVES = [
  { path: 'pressable', name: 'Pressable', colour: 'orange', built: true },
  { path: 'canvas-press', name: 'Canvas press', colour: 'yellow', built: true },
  { path: 'drag', name: 'Drag', colour: 'ink', built: true },
  { path: 'layer', name: 'Layer', colour: 'blue', built: true },
  { path: 'placement', name: 'Placement', colour: 'green', built: true },
  { path: 'list-keys', name: 'List keys', colour: 'white', built: true },
  { path: 'text-edit', name: 'Text edit', colour: 'pink', built: true },
  { path: 'search-field', name: 'Search field', colour: 'yellow', built: true },
  { path: 'toggle', name: 'Toggle', colour: 'orange', built: true },
  { path: 'value-range', name: 'Value range', colour: 'green', built: true },
  { path: 'tooltip', name: 'Tooltip', colour: 'ink', built: true },
  { path: 'announcer', name: 'Announcer', colour: 'stage', built: true },
] as const;

export type PrimitivePath = (typeof PRIMITIVES)[number]['path'];

/** Built only from the twelve: each one's card, and the primitives it is made of. */
export const COMPOSITIONS = [
  {
    path: 'menu',
    name: 'Menu',
    colour: 'blue',
    uses: ['Pressable', 'Layer', 'Placement', 'List keys', 'Toggle'],
  },
  {
    path: 'combobox',
    name: 'Listbox / Combobox',
    colour: 'yellow',
    uses: ['Search field', 'List keys', 'Layer', 'Placement', 'Announcer'],
  },
] as const;

/** A two-digit number, as the boards write it: 03 / 12. */
export const nn = (n: number): string => String(n).padStart(2, '0');
