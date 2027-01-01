import cubicBezierEasing from 'utils/cubic-bezier-easing';

// Motion shared by the three heroes. The values are measured from the Lakebase, Object Storage,
// and Functions heroes and from the database card on the homepage.

// Moving and resizing blocks: a quick start and a long, soft stop.
export const MOVE_EASE = cubicBezierEasing([0.35, 0.05, 0, 0.95]);
// Lines that draw themselves and the pointer.
export const DRAW_EASE = cubicBezierEasing([0.4, 0, 0.2, 1]);
// Columns of the chart: they switch on fast and slow down near the target.
export const GROW_EASE = (value) => 1 - (1 - value) ** 1.7;

export const FADE = 0.14;
// The final frame fades out, then the first frame fades in.
export const RESET = 0.3;

const linear = (value) => value;

export const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export const mix = (from, to, progress) => from + (to - from) * progress;

/** Eased 0-1 progress of a step that starts at `start` and lasts `duration` seconds. */
export const progress = (time, start, duration, ease = linear) =>
  ease(clamp((time - start) / duration));

/** Opacity of an element that appears at `from` and, optionally, leaves at `to`. */
export const presence = (time, from, to = Infinity, fade = FADE) =>
  progress(time, from, fade) * (1 - progress(time, to, fade));

/** Seeded generator, so the server and the browser draw the same picture. */
export const createRandom = (seed) => {
  let state = seed;

  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
};
