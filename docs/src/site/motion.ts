/**
 * The site's two physical curves: a spring (stiffness 380, damping 26, about 320 ms with one small
 * overshoot) for Esc home and snapping into a slot, and decay (friction .92 a frame, stopping under .1 px) for a
 * toss. Both step on animation frames, run `slow` times slower in slow motion, and are instant with reduced motion.
 */

export const reduced = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Vec {
  x: number;
  y: number;
}

/** Springs a point from `from` to `to`, calling `step` each frame. Answers how to stop it. */
export function spring(
  from: Vec,
  to: Vec,
  step: (at: Vec) => void,
  slow = 1,
  done?: () => void,
  feel: { stiffness: number; damping: number } = { stiffness: 380, damping: 26 },
): () => void {
  if (reduced()) {
    step(to);
    done?.();
    return () => undefined;
  }
  const [k, c] = [feel.stiffness, feel.damping];
  const at = { ...from };
  const v = { x: 0, y: 0 };
  let last = performance.now();
  let frame = requestAnimationFrame(function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000) / slow;
    last = now;
    for (const axis of ['x', 'y'] as const) {
      const force = -k * (at[axis] - to[axis]) - c * v[axis];
      v[axis] += force * dt;
      at[axis] += v[axis] * dt;
    }
    const still = Math.hypot(at.x - to.x, at.y - to.y) < 0.1 && Math.hypot(v.x, v.y) < 0.1;
    step(still ? to : at);
    if (still) done?.();
    else frame = requestAnimationFrame(tick);
  });
  return () => {
    cancelAnimationFrame(frame);
  };
}

/**
 * Lets a tossed point slide on with `velocity` (px a frame), slowing by friction .92 a frame until it moves
 * under .1 px. `keep` may hold it inside bounds. Answers how to stop it.
 */
export function decay(
  from: Vec,
  velocity: Vec,
  step: (at: Vec) => void,
  keep: (at: Vec) => Vec = (p) => p,
  slow = 1,
  done?: () => void,
): () => void {
  if (reduced()) {
    done?.();
    return () => undefined;
  }
  let at = { ...from };
  const v = { ...velocity };
  const friction = Math.pow(0.92, 1 / slow);
  let frame = requestAnimationFrame(function tick() {
    v.x *= friction;
    v.y *= friction;
    at = keep({ x: at.x + v.x / slow, y: at.y + v.y / slow });
    step(at);
    if (Math.hypot(v.x, v.y) / slow < 0.1) done?.();
    else frame = requestAnimationFrame(tick);
  });
  return () => {
    cancelAnimationFrame(frame);
  };
}

/** Tracks how fast a pointer moves, in px a frame, from its last few moves. */
export function velocity(): { add: (x: number, y: number) => void; read: () => Vec; clear: () => void } {
  let samples: { x: number; y: number; t: number }[] = [];
  return {
    add: (x, y) => {
      const t = performance.now();
      samples = [...samples.filter((s) => t - s.t < 80), { x, y, t }];
    },
    read: () => {
      const [first, last] = [samples[0], samples[samples.length - 1]];
      if (!first || !last || last.t === first.t) return { x: 0, y: 0 };
      const frames = (last.t - first.t) / 16.7;
      return { x: (last.x - first.x) / frames, y: (last.y - first.y) / frames };
    },
    clear: () => {
      samples = [];
    },
  };
}
