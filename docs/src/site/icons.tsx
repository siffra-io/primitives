import type { JSX } from '@solidjs/web';

/** The two icons the demos draw: a 16 px grid, one 1.5 px stroke in currentColor, hidden from screen readers. */
function Icon(props: { readonly class?: string | undefined; readonly children: JSX.Element }) {
  return (
    <svg
      class={props.class}
      width={16}
      height={16}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      style={{ flex: 'none' }}
      aria-hidden="true"
    >
      {props.children}
    </svg>
  );
}

export function CheckIcon(props: { readonly class?: string | undefined }) {
  return (
    <Icon class={props.class}>
      <path d="M3.5 8.5l3 3 6-7" />
    </Icon>
  );
}

export function ChevronDownIcon(props: { readonly class?: string | undefined }) {
  return (
    <Icon class={props.class}>
      <path d="M4.5 6.5 8 10l3.5-3.5" />
    </Icon>
  );
}
