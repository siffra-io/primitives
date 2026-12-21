/** The site's top line: the wordmark and links, then the count and licence, or prev and next. */
import { Show } from 'solid-js';
import { PRIMITIVES, SITE, nn } from './site.ts';
import styles from './site.module.css';

interface Page {
  readonly path: string;
  readonly name: string;
}

/**
 * `at` is the page's place in `list` (the twelve, or the compositions); `mark` writes a place ("09", "C1").
 */
export function Nav(props: {
  at?: number;
  list?: readonly Page[];
  mark?: (i: number) => string;
  /** How many there are in all, when the list holds only the live ones. */
  of?: number;
}) {
  const list = (): readonly Page[] => props.list ?? PRIMITIVES;
  const mark = (i: number): string => (props.mark ?? ((n: number) => nn(n + 1)))(i);
  const prev = () => (props.at === undefined ? undefined : list()[props.at - 1]);
  const next = () => (props.at === undefined ? undefined : list()[props.at + 1]);
  return (
    <nav class={styles.nav} aria-label="Site">
      <a class={styles.wordmark} href="#/">
        {SITE.name}
      </a>
      <a class={styles.navLink} href="#/toys">
        Primitives
      </a>
      <a class={styles.navLink} href="#/pressable">
        Docs
      </a>
      <Show when={props.at === undefined}>
        <a class={styles.navLink} href="#/toys">
          Playground
        </a>
      </Show>
      <span class={styles.spacer} />
      <Show
        when={props.at !== undefined}
        fallback={
          <>
            <span class={styles.mono}>
              {PRIMITIVES.length} primitives · {SITE.licence}
            </span>
            <Show when={SITE.github} fallback={<span class={styles.outline}>GitHub</span>}>
              {(url) => (
                <a class={styles.outline} href={url()}>
                  GitHub
                </a>
              )}
            </Show>
          </>
        }
      >
        <span class={`${styles.mono} ${styles.ink}`}>
          <Show when={prev()}>
            {(p) => (
              <a href={`#/${p().path}`}>
                ← {mark((props.at ?? 0) - 1)} {p().name}
              </a>
            )}
          </Show>
          <span>
            {' '}
            · {mark(props.at ?? 0)} / {props.of ?? (props.list ? mark(list().length - 1) : list().length)} ·{' '}
          </span>
          <Show when={next()}>
            {(n) => (
              <a href={`#/${n().path}`}>
                {mark((props.at ?? 0) + 1)} {n().name} →
              </a>
            )}
          </Show>
        </span>
      </Show>
    </nav>
  );
}
