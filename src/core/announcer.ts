/**
 * Announcer: says something to a screen reader without moving focus ("3 rows deleted.", "Saved.", an error).
 * Behaviour only, and nothing to see.
 *
 * Two hidden live regions are made once, on the first message: one polite, one assertive. Polite messages wait
 * their turn: each is given a second to be read before the next. An assertive one is said at once and the
 * queue waits behind it. The same message twice in a row (while the first is still waiting or being read) is
 * said once. A message is put in its region a moment after the region is emptied, so the same words said
 * again later are read again.
 *
 * `onAnnounce` hears each message as it is said, for a page that shows what a screen reader hears.
 */

export type Politeness = 'polite' | 'assertive';

export interface Said {
  readonly text: string;
  readonly politeness: Politeness;
}

export interface AnnounceOptions {
  /** Default `polite`: waits its turn. `assertive` cuts in: for errors, and what can't wait. */
  readonly politeness?: Politeness;
}

/** How long a polite message is left to be read before the next, in ms. */
const HOLD = 1000;
/** Between emptying a region and filling it, in ms: screen readers miss a change made at once. */
const SETTLE = 100;

const regions: Partial<Record<Politeness, HTMLElement>> = {};
const listeners = new Set<(said: Said) => void>();
let queue: string[] = [];
/** The last message asked for, how, and when: the same one twice in a row is said once. */
let last: (Said & { at: number }) | null = null;
let busyUntil = 0;
let timer = 0;

const regionFor = (politeness: Politeness): HTMLElement => {
  const had = regions[politeness];
  if (had?.isConnected) return had;
  const el = document.createElement('div');
  el.setAttribute('aria-live', politeness);
  el.setAttribute('aria-atomic', 'true');
  el.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
  el.dataset.announcer = politeness;
  // Hidden from the eye, never from a screen reader.
  Object.assign(el.style, {
    position: 'fixed',
    width: '1px',
    height: '1px',
    overflow: 'hidden',
    clipPath: 'inset(50%)',
    whiteSpace: 'nowrap',
  });
  document.body.append(el);
  regions[politeness] = el;
  return el;
};

/** A message taken back (`unsay`) while its region was settling: it is not put in. */
let withdrawn: string | null = null;

const say = (text: string, politeness: Politeness): void => {
  const region = regionFor(politeness);
  region.textContent = '';
  withdrawn = null;
  window.setTimeout(() => {
    if (withdrawn !== text) region.textContent = text;
  }, SETTLE);
  for (const listen of listeners) listen({ text, politeness });
};

/** The next polite message, when its turn has come. */
const pump = (): void => {
  window.clearTimeout(timer);
  timer = 0;
  const wait = busyUntil - performance.now();
  if (wait > 0) {
    timer = window.setTimeout(pump, wait);
    return;
  }
  const text = queue.shift();
  if (text === undefined) return;
  say(text, 'polite');
  busyUntil = performance.now() + HOLD;
  if (queue.length) timer = window.setTimeout(pump, HOLD);
};

/** Says `text` to a screen reader. */
export function announce(text: string, options: AnnounceOptions = {}): void {
  const politeness = options.politeness ?? 'polite';
  const words = text.trim();
  if (words === '') return;
  const now = performance.now();
  if (last?.text === words && last.politeness === politeness && (now - last.at < HOLD || queue.at(-1) === words)) {
    return;
  }
  last = { text: words, politeness, at: now };
  if (politeness === 'assertive') {
    say(words, 'assertive');
    // The queue waits behind it.
    busyUntil = performance.now() + HOLD;
    if (queue.length) pump();
    return;
  }
  queue.push(words);
  pump();
}

/**
 * Takes back a polite message that no longer holds (a list that has closed): it leaves the queue, and its region
 * is emptied when it still says it, so it is not left there to be found later. Other messages stay.
 */
export function unsay(text: string): void {
  const words = text.trim();
  queue = queue.filter((q) => q !== words);
  const region = regions.polite;
  if (region?.textContent === words) region.textContent = '';
  if (last?.text === words) {
    last = null;
    withdrawn = words;
  }
}

/** Hears each message as it is said. Answers how to stop. */
export function onAnnounce(listen: (said: Said) => void): () => void {
  listeners.add(listen);
  return () => {
    listeners.delete(listen);
  };
}

/** Drops what is waiting and empties both regions (a page or view that is gone). */
export function clearAnnouncements(): void {
  window.clearTimeout(timer);
  timer = 0;
  queue = [];
  last = null;
  busyUntil = 0;
  for (const region of Object.values(regions)) region.textContent = '';
}

/** How many polite messages are waiting their turn. */
export function announcementsWaiting(): number {
  return queue.length;
}
