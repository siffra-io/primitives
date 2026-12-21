/**
 * The landing: "Feel first." with a press to try and a card to toss, the toy box of all twelve,
 * every state as an attribute, and the footer.
 */
import { For, createSignal, onCleanup, untrack } from 'solid-js';
import { createDraggable, createPressable } from '@siffralabs/primitives/solid';
import { Nav } from '../site/Nav.tsx';
import { COMPOSITIONS, SITE } from '../site/site.ts';
import { MenuDemo } from '../stages/MenuDemo.tsx';
import { ComboDemo } from '../stages/ComboDemo.tsx';
import { decay, reduced, spring, velocity } from '../site/motion.ts';
import { Toys } from './Toys.tsx';
import styles from './landing.module.css';

/** The stylesheet the states section shows (the unit kept apart so the sample reads as text, not a size). */
const PX = 'px';
const CODE = `[data-pressed] { transform: scale(.96) }\n[data-focus-visible] { outline: 2${PX} solid }\n`;

const STATES = ['rest', 'data-hovered', 'data-pressed', 'data-focus-visible', 'data-disabled'] as const;

/**
 * The big orange press: it squashes under the finger (80 ms, anchored at the
 * bottom), a ring ripples out from the press point (480 ms, one per press), it stretches and springs back on
 * release with one overshoot (520 / 18), and a counter on it rolls on. From the keyboard: the same squash, the
 * ripple from the centre, no overshoot. Reduced motion: only the fill darkens, the counter still ticks.
 */
function PressCircle() {
  let el: HTMLElement | undefined;
  let point: { x: number; y: number } | null = null;
  let stop: () => void = () => undefined;
  const [count, setCount] = createSignal(0);
  onCleanup(() => {
    stop();
  });

  const ripple = (keyboard: boolean): void => {
    if (!el) return;
    const box = el.getBoundingClientRect();
    const ring = document.createElement('span');
    ring.className = styles.ring ?? '';
    const at =
      keyboard || !point ? { x: box.width / 2, y: box.height / 2 } : { x: point.x - box.left, y: point.y - box.top };
    ring.style.left = `${String(at.x)}px`;
    ring.style.top = `${String(at.y)}px`;
    ring.addEventListener('animationend', () => {
      ring.remove();
    });
    el.append(ring);
  };

  const ref = createPressable(() => ({
    onPressStart: (press) => {
      stop();
      if (el) el.style.scale = '';
      ripple(press.source === 'keyboard');
    },
    onPress: (press) => {
      setCount((n) => n + 1);
      if (!el || reduced()) return;
      const ball = el;
      if (press.source === 'keyboard') {
        ball.animate([{ scale: '0.94 1.06' }, { scale: '1 1' }], { duration: 80, easing: 'cubic-bezier(.2,0,0,1)' });
        return;
      }
      // Stretched, then sprung back to round with one overshoot (in hundredths, so the spring's 0.1 is fine).
      stop = spring(
        { x: 94, y: 106 },
        { x: 100, y: 100 },
        (s) => {
          ball.style.scale = `${String(s.x / 100)} ${String(s.y / 100)}`;
        },
        1,
        () => {
          ball.style.scale = '';
        },
        { stiffness: 520, damping: 18 },
      );
    },
  }));
  return (
    <button
      ref={(node) => {
        el = node;
        // Heard before the press itself (capture), so the ring starts where the pointer went down.
        node.addEventListener(
          'pointerdown',
          (event) => {
            point = { x: event.clientX, y: event.clientY };
          },
          true,
        );
        ref(node);
      }}
      class={styles.circle}
      type="button"
      aria-label={`Press, pressed ${String(count())} times`}
    >
      <span class={styles.circleWord}>Press</span>
      <span class={styles.counter}>{count()}</span>
    </button>
  );
}

/** How much of the card always stays on the page. */
const VISIBLE = 48;

/**
 * The black card: it goes anywhere on the page, above everything,
 * and a toss slides on with friction; at least 48 px of it always stays on the page. Once it is more than half
 * its width from home, home shows a dashed outline and a Recall pill. Recall, or Esc while dragging, flies it
 * home on an arc with one overshoot (300 / 24). Dropped back on home, it snaps in.
 */
function TossCard() {
  let el: HTMLElement | undefined;
  let at = { x: 0, y: 0 };
  let from = at;
  let stop: () => void = () => undefined;
  const [away, setAway] = createSignal(false);
  const speed = velocity();

  const size = (): { w: number; h: number } => ({ w: el?.offsetWidth ?? 0, h: el?.offsetHeight ?? 0 });
  const put = (p: { x: number; y: number }): void => {
    at = p;
    if (el) el.style.translate = `${String(p.x)}px ${String(p.y)}px`;
    setAway(Math.hypot(p.x, p.y) > size().w / 2);
  };
  /** Keeps 48 px of it on the page (the whole document, not the window). */
  const keep = (p: { x: number; y: number }) => {
    if (!el) return p;
    const r = el.getBoundingClientRect();
    const home = { left: r.left + scrollX - at.x, top: r.top + scrollY - at.y };
    const { w, h } = size();
    // The page's own size: the window's width, the body's height (the card itself never stretches either).
    const [width, height] = [document.documentElement.clientWidth, document.body.offsetHeight];
    return {
      x: Math.max(VISIBLE - w - home.left, Math.min(width - VISIBLE - home.left, p.x)),
      y: Math.max(VISIBLE - h - home.top, Math.min(height - VISIBLE - home.top, p.y)),
    };
  };
  /** Home on an arc: a spring on the way there (one overshoot), lifted in the middle. */
  const flyHome = (): void => {
    stop();
    const start = at;
    const lift = Math.min(160, Math.hypot(start.x, start.y) / 4);
    stop = spring(
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      (p) => {
        const t = p.x / 100;
        const arc = Math.sin(Math.min(Math.max(t, 0), 1) * Math.PI) * lift;
        put({ x: start.x * (1 - t), y: start.y * (1 - t) - arc });
      },
      1,
      () => {
        put({ x: 0, y: 0 });
      },
      { stiffness: 300, damping: 24 },
    );
  };

  const { ref } = createDraggable(() => ({
    onStart: () => {
      stop();
      speed.clear();
      from = at;
    },
    onMove: (p) => {
      speed.add(p.x, p.y);
      put(keep({ x: from.x + p.dx, y: from.y + p.dy }));
      if (el) el.style.rotate = `${String(Math.max(-8, Math.min(0, -4 + speed.read().x * 0.5)))}deg`;
    },
    onEnd: () => {
      if (el) el.style.rotate = '';
      // Let go over home: it snaps in.
      if (Math.hypot(at.x, at.y) <= size().w / 2) {
        stop = spring(at, { x: 0, y: 0 }, put);
        return;
      }
      stop = decay(at, speed.read(), put, keep);
    },
    onCancel: () => {
      if (el) el.style.rotate = '';
      flyHome();
    },
  }));
  const recall = createPressable(() => ({ onPress: flyHome }));
  onCleanup(() => {
    stop();
  });
  return (
    <>
      <div class={styles.home} data-away={away() ? '' : undefined} aria-hidden={away() ? undefined : 'true'}>
        <button ref={recall} class={styles.recall} type="button" tabindex={away() ? 0 : -1}>
          ↩ Recall
        </button>
      </div>
      <div
        ref={(node) => {
          el = node;
          ref(node);
        }}
        class={styles.toss}
      >
        Drag · Esc puts it back
      </div>
    </>
  );
}

export function Landing(props: { toys?: boolean }) {
  const [copied, setCopied] = createSignal(false);
  let box: HTMLElement | undefined;
  const play = createPressable(() => ({
    onPress: () => box?.scrollIntoView({ behavior: 'smooth' }),
  }));
  const copy = createPressable(() => ({
    onPress: () => {
      void navigator.clipboard.writeText(SITE.install).then(() => {
        setCopied(true);
      });
    },
  }));
  // Opened at the toys: brought into view once, as the page opens.
  if (untrack(() => props.toys)) requestAnimationFrame(() => box?.scrollIntoView());

  return (
    <div class={styles.page}>
      <Nav />
      <section class={styles.hero}>
        <h1 class={styles.feel}>
          Feel <i>first.</i>
        </h1>
        <div class={styles.intro}>
          <p class={styles.lede}>
            Style-less interaction primitives. Presses that let go when you slide off. Drags that put things back on
            Esc. Layers that return your focus. You bring the look.
          </p>
          <div class={styles.actions}>
            <button ref={play} class={styles.cta} type="button">
              Play with all twelve ↓
            </button>
            <span class={styles.mono}>{SITE.install}</span>
            <button ref={copy} class={styles.copy} type="button">
              {copied() ? 'copied' : 'copy'}
            </button>
          </div>
        </div>
        <p class={`${styles.note} ${styles.noteLeft}`}>everything on this page is a real primitive →</p>
        <div class={styles.play}>
          <PressCircle />
          <TossCard />
        </div>
        <p class={`${styles.note} ${styles.noteBelow}`}>← toss it; it slides and settles</p>
      </section>

      <section ref={(el) => (box = el)} class={styles.part} id="toys">
        <div class={styles.partHead}>
          <h2 class={styles.partTitle}>The toy box</h2>
          <span class={styles.mono}>press · drag · Tab through · every card is live</span>
        </div>
        <p class={`${styles.note} ${styles.noteHover}`}>hover: the card lifts 4 px and straightens</p>
        <Toys />
      </section>

      <section class={styles.part}>
        <div class={styles.partHead}>
          <h2 class={styles.partTitle}>
            Put <i>together</i>
          </h2>
          <span class={styles.mono}>compositions · built only from the twelve</span>
        </div>
        <div class={styles.puts}>
          <For each={COMPOSITIONS}>
            {(c) => (
              <article class={styles.put}>
                <div class={styles.putStage}>{c.path === 'menu' ? <MenuDemo small /> : <ComboDemo small />}</div>
                <div class={styles.putFoot}>
                  <a class={styles.putTitle} href={`#/${c.path}`}>
                    {c.path === 'menu' ? c.name : 'Combobox'}
                  </a>
                  <span class={styles.mono}>{c.uses.join(' · ')}</span>
                </div>
              </article>
            )}
          </For>
        </div>
      </section>

      <section class={styles.part}>
        <h2 class={styles.partTitle}>
          Every state is <i>an attribute.</i>
        </h2>
        <div class={styles.states}>
          <For each={STATES}>
            {(state) => (
              <figure class={styles.state}>
                <div class={styles.stateBox}>
                  <span class={styles.save} {...{ [state]: state === 'rest' ? undefined : '' }}>
                    Save
                  </span>
                </div>
                <figcaption class={`${styles.mono} ${styles.ink}`}>{state}</figcaption>
              </figure>
            )}
          </For>
        </div>
        <div class={styles.closing}>
          <pre class={styles.code}>
            {CODE}
            <span class={styles.dim}>/* you write the look. we keep the states honest. */</span>
          </pre>
          <p class={styles.works}>
            Works with mouse, touch, pen and keyboard. Screen readers hear one clean message. Reduced motion is
            respected everywhere. Solid today.
          </p>
        </div>
      </section>

      <footer class={styles.footer}>
        <span class={styles.ink}>{SITE.name}</span>
        <a href="#/pressable">Docs</a>
        <span>Changelog</span>
        <span>GitHub</span>
        <span class={styles.spacer} />
        <span>{SITE.licence}</span>
      </footer>
    </div>
  );
}
