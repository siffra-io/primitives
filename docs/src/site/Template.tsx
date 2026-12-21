/**
 * A primitive's page: its title and lede, the live stage first, two or three small examples, then
 * the reference (install, options, attributes, keys) at the bottom.
 */
import { For, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Nav } from './Nav.tsx';
import { COMPOSITIONS, PRIMITIVES, SITE } from './site.ts';
import styles from './site.module.css';

/** Text with `code` in backticks. */
export function Text(props: { of: string }) {
  return (
    <For each={props.of.split('`')} keyed={false}>
      {(part, i) => (i % 2 === 1 ? <code class={styles.code}>{part()}</code> : <>{part()}</>)}
    </For>
  );
}

export function RefTable(props: { head: readonly string[]; rows: readonly (readonly string[])[] }) {
  return (
    <table class={styles.table}>
      <thead>
        <tr>
          <For each={props.head}>{(cell) => <th scope="col">{cell}</th>}</For>
        </tr>
      </thead>
      <tbody>
        <For each={props.rows}>
          {(row) => (
            <tr>
              <For each={row}>
                {(cell, i) => (
                  <td class={i() === 0 ? styles.name : undefined}>
                    <Text of={cell} />
                  </td>
                )}
              </For>
            </tr>
          )}
        </For>
      </tbody>
    </table>
  );
}

/** One of the small live examples under the stage. */
export function Example(props: { title: string; children: JSX.Element }) {
  return (
    <div class={styles.example}>
      <p class={styles.exampleTitle}>{props.title}</p>
      <div class={styles.exampleBody}>{props.children}</div>
    </div>
  );
}

export function Template(props: {
  path: string;
  lede: string;
  stage: JSX.Element;
  examples: JSX.Element;
  /** The import line(s) shown above the tables. */
  usage: string;
  options: readonly (readonly string[])[];
  /** Extra tables beside the options (what a call answers, the handle's methods). */
  more?: JSX.Element;
  attributes: readonly (readonly string[])[];
  keys: readonly (readonly string[])[];
}) {
  const at = () => PRIMITIVES.findIndex((p) => p.path === props.path);
  /** A composition's place, when the page is one. */
  const put = () => COMPOSITIONS.findIndex((c) => c.path === props.path);
  const name = () => PRIMITIVES[at()]?.name ?? COMPOSITIONS[put()]?.name ?? '';
  return (
    <div class={styles.page}>
      <Show when={put() >= 0} fallback={<Nav at={at()} />}>
        <Nav at={put()} list={COMPOSITIONS} mark={(i) => `C${String(i + 1)}`} />
      </Show>
      <header class={styles.head}>
        <h1 class={styles.title}>{name()}</h1>
        <p class={styles.lede}>{props.lede}</p>
        <div class={styles.badges}>
          <Show when={put() >= 0}>
            <span class={styles.badge}>composition</span>
          </Show>
          <span class={styles.badge}>live</span>
          <span class={styles.badge}>Solid</span>
        </div>
      </header>
      {props.stage}
      <section class={styles.part}>
        <h2 class={styles.partTitle}>
          More ways to use it <span class={styles.mono}>small live examples</span>
        </h2>
        <div class={styles.examples}>{props.examples}</div>
      </section>
      <section class={styles.part}>
        <h2 class={styles.partTitle}>Reference</h2>
        <pre class={styles.snippet}>
          <span class={styles.dim}>{SITE.install}</span>
          {'\n'}
          {props.usage}
        </pre>
        <div class={styles.refGrid}>
          <div>
            <RefTable head={['Option', 'Type', 'Default', 'What it does']} rows={props.options} />
            {props.more}
          </div>
          <div>
            <Show when={props.attributes.length > 0}>
              <RefTable head={['Data attribute', 'When']} rows={props.attributes} />
            </Show>
            <Show when={props.keys.length > 0}>
              <RefTable head={['Key', 'Does']} rows={props.keys} />
            </Show>
          </div>
        </div>
      </section>
      <footer class={styles.footer}>
        <span class={styles.ink}>{SITE.name}</span>
        <a href="#/toys">Primitives</a>
        <span class={styles.spacer} />
        <span>{SITE.licence}</span>
      </footer>
    </div>
  );
}
