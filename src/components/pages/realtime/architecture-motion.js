// Motion for the Realtime Architecture diagram.
//
// Timings and curves come from the homepage Lakebase architecture Rive file
// (public/animations/pages/home/lakebase-postgres.riv, 60 fps): its hotspot
// lines, popup "in" timelines, the 150 ms popup exit and the autoplay timers.
// Rive's popup artboards are drawn at 2×, so their distances are halved here.
// The dot-grid loops follow the motion notes in the Neon Website 3.5 Figma file.

export const STAGE_WIDTH = 1344;
export const STAGE_HEIGHT = 637;
export const POPUP_WIDTH = 182;
export const POPUP_HEIGHT = 208;

export const TIMING = {
  autoHold: 5000, // auto_timer, 300 frames
  autoGap: 500, // auto_gap, 30 frames
  resumeDelay: 1000, // resume_timer, 60 frames
  firstDelay: 400,
  popupExit: 150,
  // The popup starts appearing when the connector line (300 ms) is 85 % drawn;
  // its timelines, set up for a start at 167 ms (Rive frame 10), shift by this.
  popupShift: Math.round(300 * 0.85) - 167,
};

// Each item maps a Figma hotspot to its popup. Coordinates are in the
// 1344 × 637 diagram frame: `hotspot` is the 12 px square's top-left corner,
// centered on the top edge of its box, as on the homepage Lakebase diagram;
// `popupOffset` moves the popup's top-left corner away from the hotspot by the
// same distance as in Figma, so popups follow their hotspots; `anchor` is where
// the connector line ends, relative to the popup (the line runs under the
// popup's edge, as in Figma).
// `card` is the box whose whole area opens the popup on hover or tap, as the
// homepage's hover zones do: [left, top, width, height].
export const ARCHITECTURE_ITEMS = [
  {
    id: 'primary',
    label: 'Your primary stays fast',
    title: 'Primary stays fast',
    lines: ['Writes → primary', 'Live reads → replica', 'Latency unchanged'],
    card: [54, 345, 266, 99],
    hotspot: [181, 339],
    // Same spot as in Figma, 104 px left of the diagram.
    popupOffset: [-285, -284],
    anchor: [182, 161],
    scene: 'primary',
  },
  {
    id: 'polling',
    label: 'Cut the cost of polling',
    title: 'Cut polling cost',
    lines: ['Query load ↓', 'Compute cost ↓', 'Runs on write only'],
    card: [398, 345, 266, 99],
    hotspot: [525, 339],
    // Right of Live SQL API, a little higher than in Figma.
    popupOffset: [220, -228],
    anchor: [30, 199],
    scene: 'polling',
  },
  {
    id: 'zero',
    label: 'Scales to zero',
    title: 'Scales to zero',
    lines: ['Users stay subscribed', 'Idle compute → 0', 'New query wakes it'],
    card: [373, 117, 316, 99],
    hotspot: [525, 111],
    // Same spot as in Figma, right of the Server and Agent chips.
    popupOffset: [412, -258],
    anchor: [176, 157],
    scene: 'zero',
  },
  {
    id: 'branches',
    label: 'Branches with data',
    title: 'Branches with data',
    lines: ['Realtime per branch', 'Child inherits it', 'Previews go live'],
    card: [54, 464, 610, 96],
    hotspot: [353, 458],
    popupOffset: [-209, 138],
    anchor: [86, 22],
    scene: 'branches',
  },
];

// Dot grid: 10 × 6 cells on a 16 px pitch inside the popup's 166 × 109 frame.
export const GRID_COLS = 10;
export const GRID_ROWS = 6;
export const GRID_PITCH = 16;
export const GRID_OFFSET = [5, 8];

// Cell values: 'dot' (empty), 'off' (dark cell), 20 / 66 / 100 (white at that
// opacity) and 'ring' (an outlined cell: an incoming write).
const TOKENS = { '.': 'dot', x: 'off', 2: 20, 6: 66, W: 100, o: 'ring' };
const parse = (rows) => rows.flatMap((row) => row.split(' ').map((token) => TOKENS[token]));
const index = (col, row) => row * GRID_COLS + col;

// The Figma key frames. Each loop starts from its key frame.
export const KEY_FRAMES = {
  primary: parse([
    '. . . . . . . . . .',
    'W W W . . . . W 6 W',
    'W W W 6 . 2 . 6 x W',
    'W W W . . . . 2 W 6',
    'W W W . . . . W 6 x',
    '. . . . . . . . . .',
  ]),
  polling: parse([
    '. . . . 2 . . . . .',
    '. . . 2 6 2 . . . .',
    '. . 2 6 W 6 2 . . .',
    '. . . 2 6 2 . . . .',
    '. . . . 2 . . . . .',
    '. . . . . . . . o .',
  ]),
  // An area graph of compute load: a line on top (brighter where the load is
  // higher) and a dim fill below.
  zero: parse([
    '. . . . W . . . . .',
    '. . . W 2 . W . . .',
    '. W . 2 2 W 2 . W .',
    '6 2 6 2 2 2 2 6 2 .',
    '2 2 2 2 2 2 2 2 2 2',
    '2 2 2 2 2 2 2 2 2 2',
  ]),
  branches: parse([
    '. . . . . . . . . .',
    '6 6 6 6 6 6 6 W 6 6',
    '. . . . . . . . . .',
    '. . . 6 6 6 6 W 6 6',
    '. . . . . . . . . .',
    '. . . . . 6 6 W 6 6',
  ]),
};

// Branch connectors in the "Branches with data" frame: [left, top, height].
export const BRANCH_LINES = [
  [59, 36, 20],
  [91, 36, 52],
];

// Deterministic noise, so every frame is a pure function of time.
const noise = (a, b = 0) => {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const empty = () => new Array(GRID_COLS * GRID_ROWS).fill('dot');

// Rive's description reveal (TextModifierRange, frames 10–58) uses
// cubic-bezier(0.42, 0, 0.1734, 1). Return when the curve reaches `progress`,
// as a fraction of the reveal's duration.
const bezier = (p1, p2, t) => 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3;
export const revealTime = (progress, [x1, y1, x2, y2] = [0.42, 0, 0.1734, 1]) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (bezier(y1, y2, mid) < progress) lo = mid;
    else hi = mid;
  }
  return bezier(x1, x2, (lo + hi) / 2);
};

// The inverse: the curve's progress at a given fraction of its duration.
export const easeAt = (time, [x1, y1, x2, y2]) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (bezier(x1, x2, mid) < time) lo = mid;
    else hi = mid;
  }
  return bezier(y1, y2, (lo + hi) / 2);
};

// Idea: the primary is never disturbed. Requests leave the primary block one
// at a time (sometimes two) and cross to the replica. The replica cell a
// request reaches grows for a moment as it accepts it ('pop'), then flickers
// while it processes it and fades back. Meanwhile the replica's cells drift
// slowly between grays, so it never looks idle. The primary block stays still.
const PRIMARY_STEP = 180;
const PRIMARY_EVERY = 1700;
const PRIMARY_FIRST = 300;
const PROCESSING_STEPS = 8;
const PROCESSING_LEVELS = [100, 20, 100, 66];
// The replica is never still: each cell keeps stepping up and down a scale of
// grays (d1–d4: white at 66, 52, 38 and 26 %, all darker than the primary),
// one step every 0.6–0.9 s, and each step cross-fades over 0.7 s. Cells start
// at different points of the scale, so neighbors change in turn and the block
// is moving from the very first frame.
const DRIFT_CYCLE = ['d1', 'd2', 'd3', 'd4', 'd3', 'd2'];
const drift = (col, row, t) => {
  const i = index(col, row);
  const period = 600 + noise(i, 21) * 300;
  const step = Math.floor(t / period + noise(i, 22) * DRIFT_CYCLE.length);
  return DRIFT_CYCLE[step % DRIFT_CYCLE.length];
};
// Sometimes a second request follows two steps behind, in another row.
const PAIR_CHANCE = 0.4;
const PAIR_OFFSET = 2 * PRIMARY_STEP;

const primaryRequests = (k) => {
  const first = {
    start: PRIMARY_FIRST + k * PRIMARY_EVERY,
    row: 1 + Math.floor(noise(k, 99) * 4),
    target: 7 + Math.floor(noise(k, 98) * 3),
    seed: k,
  };
  if (noise(k, 77) >= PAIR_CHANCE) return [first];
  return [
    first,
    {
      start: first.start + PAIR_OFFSET,
      row: 1 + ((first.row + Math.floor(noise(k, 76) * 3)) % 4),
      target: 7 + Math.floor(noise(k, 75) * 3),
      seed: k + 1000,
    },
  ];
};

const primary = (t) => {
  const cells = [...KEY_FRAMES.primary];

  // Idle: an empty gap and a slowly drifting replica.
  for (let row = 1; row <= 4; row += 1) {
    for (let col = 3; col <= 6; col += 1) cells[index(col, row)] = 'dot';
    for (let col = 7; col <= 9; col += 1) cells[index(col, row)] = drift(col, row, t);
  }

  const last = Math.floor((t - PRIMARY_FIRST) / PRIMARY_EVERY);
  const requests = [];
  for (let k = Math.max(0, last - 2); k <= last; k += 1) requests.push(...primaryRequests(k));

  requests.forEach(({ start, row, target, seed }) => {
    if (t < start) return;
    const col = 3 + Math.floor((t - start) / PRIMARY_STEP);

    if (col < target) {
      // In the gap the request is a gray cell with a dim trail; inside the
      // replica it is white on its way to the target cell.
      cells[index(col, row)] = col <= 6 ? 66 : 100;
      if (col > 3 && col <= 7) cells[index(col - 1, row)] = 20;
    } else if (col === target) {
      cells[index(target, row)] = 'pop';
    } else if (col - target <= PROCESSING_STEPS) {
      cells[index(target, row)] =
        PROCESSING_LEVELS[Math.floor(noise(seed * 31 + col, 5) * PROCESSING_LEVELS.length)];
    }
  });
  return { cells };
};

// Intro: a 3-column block assembles in the middle, square by square in random
// order, each square springing in ('pop'). Then it splits: one copy slides left
// into the primary block, the other slides right into the replica, and each
// takes its block's color on arrival. The grid is 10 columns wide, so the block sits at
// columns 3–5 and the right copy travels one step further than the left one.
const ASSEMBLE_START = 200;
const ASSEMBLE_SPREAD = 400;
const POP_TIME = 180;
const SPLIT_START = 750;
const SPLIT_STEP = 90;
const BLOCK_COL = 3;
const primaryIntro = (t) => {
  const cells = empty();
  const split = Math.floor((t - SPLIT_START) / SPLIT_STEP);

  if (split < 0) {
    for (let row = 1; row <= 4; row += 1) {
      for (let col = BLOCK_COL; col < BLOCK_COL + 3; col += 1) {
        const i = index(col, row);
        const age = t - (ASSEMBLE_START + noise(i, 11) * ASSEMBLE_SPREAD);
        if (age >= 0) cells[i] = age < POP_TIME ? 'pop' : 100;
      }
    }
    return { cells };
  }

  const idle = primary(0).cells;
  const left = Math.max(0, BLOCK_COL - split);
  const right = Math.min(7, BLOCK_COL + split);
  for (let row = 1; row <= 4; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      // Each copy is white while it moves and takes its block's color once it
      // is in place: white on the left, the replica's darker idle on the right.
      const l = index(left + col, row);
      cells[l] = left === 0 ? idle[l] : 100;
      const i = index(right + col, row);
      cells[i] = right === 7 ? idle[i] : 100;
    }
  }
  return { cells };
};

// Idea: no work until something changes. The grid is quiet. A write lands
// (an outlined cell), travels cell by cell to the center, and only then does
// the center light up and one ripple spread out: work happens because data
// changed, not on a timer. The center springs in slightly larger ('pop').
const POLLING_CENTER = [4, 2];
const POLLING_WRITES = [
  [8, 5],
  [1, 4],
  [8, 0],
  [0, 1],
];
const WRITE_AT = 600;
const WRITE_HOLD = 250;
const WRITE_STEP = 70;
// The ripple: its front reaches ring d (cells d steps from the center) at
// reachTime(d), spaced on RIPPLE_EASE. The curve is used up to 3/4 of its way,
// skipping its slow tail, so the ripple keeps its speed to the edges. Each cell
// brightens over RISE ms as the front arrives, then fades out over FADE ms with
// an ease-out, so every cell has the same soft fade however fast the front is.
// Brightness is written as 'a<0–1>' and drawn directly every frame.
const RIPPLE_EASE = [0.65, 0, 0.2, 1];
const RIPPLE_SPAN = 1500;
// The curve spaces rings 1–6; rings 7–8 (the far corners: the center is off the
// middle of the grid) keep the last spacing, so the ripple runs off the grid
// instead of stopping at its edges. Rings dim with distance (full white up to
// ring 2, then 11 % less per ring), so the ripple dissipates as it travels.
const RIPPLE_CURVE_RINGS = 6;
const RIPPLE_MAX = 8;
const ringPeak = (d) => 1 - Math.max(0, d - 2) * 0.11;
const RISE = 90;
const FADE = 550;
const FADE_EASE = [0, 0, 0.2, 1];
const POLLING_CYCLE = 3000;

const curveTime = (d, ease, span) => span * revealTime(d / (RIPPLE_CURVE_RINGS + 2), ease);
const reachTime = (d, ease = RIPPLE_EASE, span = RIPPLE_SPAN) => {
  if (d <= RIPPLE_CURVE_RINGS) return curveTime(d, ease, span);
  const last = curveTime(RIPPLE_CURVE_RINGS, ease, span);
  return last + (d - RIPPLE_CURVE_RINGS) * (last - curveTime(RIPPLE_CURVE_RINGS - 1, ease, span));
};
const level = (value) => (value < 0.02 ? 'dot' : `a${value.toFixed(2)}`);
const fadeOut = (since, peak = 1) =>
  level(peak * (1 - easeAt(Math.min(1, since / FADE), FADE_EASE)));

// The write's path to the center: along its row first, then its column.
const writePath = ([col, row]) => {
  const [cx, cy] = POLLING_CENTER;
  const path = [];
  for (let c = col; c !== cx; c += Math.sign(cx - col)) path.push([c, row]);
  for (let r = row; r !== cy; r += Math.sign(cy - row)) path.push([cx, r]);
  path.push([cx, cy]);
  return path;
};

// lead skips the ripple's slow start (the intro uses it to start right away);
// ease and span are the curve the rings are spaced on and its length.
// The center pops in, stays white until the first ring lights, then fades.
const pollingRipple = (hit, lead = 0, ease = RIPPLE_EASE, span = RIPPLE_SPAN) => {
  const cells = empty();
  const centerFade = Math.max(POP_TIME, reachTime(1, ease, span) - lead);
  cells.forEach((_, i) => {
    const col = i % GRID_COLS;
    const row = Math.floor(i / GRID_COLS);
    const d = Math.abs(col - POLLING_CENTER[0]) + Math.abs(row - POLLING_CENTER[1]);
    if (d === 0) {
      if (hit < POP_TIME) cells[i] = 'pop';
      else if (hit < centerFade) cells[i] = 100;
      else cells[i] = fadeOut(hit - centerFade);
    } else if (d <= RIPPLE_MAX) {
      const since = hit - (reachTime(d, ease, span) - lead);
      const peak = ringPeak(d);
      if (since >= -RISE && since < 0) cells[i] = level(peak * (1 + since / RISE));
      else if (since >= 0) cells[i] = fadeOut(since, peak);
    }
  });
  return cells;
};

// The loop starts just before its first write, so a write arrives right after
// the intro's ripple fades; later cycles keep their quiet start.
const POLLING_LOOP_OFFSET = WRITE_AT - 100;

const polling = (t) => {
  const u = (t + POLLING_LOOP_OFFSET) % POLLING_CYCLE;
  const cycle = Math.floor((t + POLLING_LOOP_OFFSET) / POLLING_CYCLE);
  const path = writePath(POLLING_WRITES[cycle % POLLING_WRITES.length]);
  const hit = WRITE_AT + WRITE_HOLD + (path.length - 1) * WRITE_STEP;

  if (u >= hit) return { cells: pollingRipple(u - hit) };
  const cells = empty();
  if (u >= WRITE_AT) {
    const step = Math.max(0, Math.floor((u - WRITE_AT - WRITE_HOLD) / WRITE_STEP));
    const [col, row] = path[Math.min(step, path.length - 1)];
    cells[index(col, row)] = 'ring';
  }
  return { cells };
};

// Intro for "Cut polling cost": the center pops in and one ripple spreads
// from it right away (skipping the curve's slow start), as in the loop but
// without a write; then the grid goes quiet.
const POLLING_INTRO_START = 200;
// The intro's ripple has its own curve and runs 37 % faster than the loop's.
const INTRO_RIPPLE_EASE = [0.278, 0.299, 0.406, 0.96];
const INTRO_RIPPLE_SPAN = RIPPLE_SPAN * 0.63;
const INTRO_LEAD = reachTime(1, INTRO_RIPPLE_EASE, INTRO_RIPPLE_SPAN) - 100;
const pollingIntro = (t) =>
  t < POLLING_INTRO_START
    ? { cells: empty() }
    : {
        cells: pollingRipple(
          t - POLLING_INTRO_START,
          INTRO_LEAD,
          INTRO_RIPPLE_EASE,
          INTRO_RIPPLE_SPAN
        ),
      };
// The loop takes over as the ripple's last cells finish fading.
const POLLING_INTRO_END =
  POLLING_INTRO_START +
  reachTime(RIPPLE_MAX, INTRO_RIPPLE_EASE, INTRO_RIPPLE_SPAN) -
  INTRO_LEAD +
  FADE * 0.85;

// Intro for "Scales to zero": as in "Primary stays fast", the graph assembles
// square by square in random order, each square springing in in its own color.
const POPS = { 100: 'pop', 66: 'pop66', 20: 'pop20' };
const ZERO_INTRO_SPREAD = 500;
const zeroIntro = (t) => {
  const cells = empty();
  KEY_FRAMES.zero.forEach((value, i) => {
    if (value === 'dot') return;
    const age = t - (ASSEMBLE_START + noise(i, 13) * ZERO_INTRO_SPREAD);
    if (age >= 0) cells[i] = age < POP_TIME ? POPS[value] : value;
  });
  return { cells };
};
const ZERO_INTRO_END = ASSEMBLE_START + ZERO_INTRO_SPREAD + POP_TIME + 150;

// Idea: compute sleeps when nobody uses it. The grid is one area graph of
// compute load: each column's top cell is the white line, the cells below it a
// dim fill, and the bottom row is the floor. When nobody uses it, the whole
// graph sinks, each column on an ease-in (with a slight right-to-left lag),
// until only the floor is left: a flat dim line, compute at zero while
// the connection stays up. Then a new query wakes it: one after another from
// left to right, the columns grow back up from the floor.
const ZERO_HEIGHTS = [3, 4, 3, 5, 6, 4, 5, 3, 4, 2];
// The ease-in already starts slowly, so the graph holds only briefly first.
const ZERO_SINK_AT = 250;
// Each column sinks to the floor on an ease-in (its first drop comes slowly,
// the last ones quickly) over 140 ms per cell, so low columns land early and
// tall ones late, and columns start 35 ms apart from the right. That way the
// columns never take their last step together and no row vanishes at once.
const ZERO_SINK_PER_CELL = 140;
const ZERO_SINK_EASE = [0.42, 0, 1, 1];
const ZERO_SINK_LAG = 35;
// The floor is reached at ~1.2 s; after a short pause the graph grows back.
const ZERO_GROW_AT = 1600;
const ZERO_CELL_STEP = 70;
const ZERO_STAGGER = 110;
const ZERO_CYCLE = 3400;

const zeroHeight = (col, u) => {
  const full = ZERO_HEIGHTS[col];
  if (u < ZERO_GROW_AT) {
    const since = u - ZERO_SINK_AT - (GRID_COLS - 1 - col) * ZERO_SINK_LAG;
    if (since < 0) return full;
    const duration = (full - 1) * ZERO_SINK_PER_CELL;
    const progress = easeAt(Math.min(1, since / duration), ZERO_SINK_EASE);
    return full - Math.floor(progress * (full - 1) + 1e-6);
  }
  const since = u - ZERO_GROW_AT - col * ZERO_STAGGER;
  if (since < 0) return 1;
  return Math.min(full, 2 + Math.floor(since / ZERO_CELL_STEP));
};

const zeroLine = (h) => {
  if (h >= 4) return 100;
  return h === 3 ? 66 : 20;
};

const zero = (t) => {
  const u = t % ZERO_CYCLE;
  const cells = empty();
  for (let col = 0; col < GRID_COLS; col += 1) {
    const h = zeroHeight(col, u);
    const top = GRID_ROWS - h;
    for (let row = top; row < GRID_ROWS; row += 1) {
      // The line's brightness follows the load: white when high, gray when
      // low, and as dim as the fill near the floor. So the sinking graph fades
      // into the floor instead of forming a white strip just above it.
      cells[index(col, row)] = row === top ? zeroLine(h) : 20;
    }
  }
  return { cells };
};

// Idea: every branch gets live updates. A bright vertical line sweeps across
// the grid and lights every branch row at the same moment. It moves on
// SWEEP_EASE, entering from beyond the left edge and leaving past the right
// one. Each cell brightens from gray to white as the line reaches its column
// and fades back over FLASH_FADE: drawn as 'w<0–1>', a continuous gray-to-white
// level, so the flashes are soft.
const BRANCH_BASE = KEY_FRAMES.branches.map((value) => (value === 100 ? 66 : value));
const SWEEP_FROM = -4;
const SWEEP_TO = 170;
const SWEEP_EASE = [0.564, 0.231, 0.669, 0.836];
const SWEEP_DURATION = 1700;
const SWEEP_WAIT = 300;
const SWEEP_CYCLE = 2800;
const FLASH_RISE = 70;
const FLASH_FADE = 450;
const columnCenter = (col) => GRID_OFFSET[0] + col * GRID_PITCH + 6;
// When the line crosses each column's center.
const sweepReach = (col) =>
  SWEEP_DURATION *
  revealTime((columnCenter(col) - SWEEP_FROM) / (SWEEP_TO - SWEEP_FROM), SWEEP_EASE);

const flash = (value, since) => {
  if (since < -FLASH_RISE) return value;
  const level =
    since < 0 ? 1 + since / FLASH_RISE : 1 - easeAt(Math.min(1, since / FLASH_FADE), FADE_EASE);
  return level < 0.02 ? value : `w${level.toFixed(2)}`;
};

const branches = (t) => {
  const u = t % SWEEP_CYCLE;
  const since = u - SWEEP_WAIT;
  const cells = [...BRANCH_BASE];
  const moving = since >= 0 && since < SWEEP_DURATION;
  const sweep = moving
    ? SWEEP_FROM + (SWEEP_TO - SWEEP_FROM) * easeAt(since / SWEEP_DURATION, SWEEP_EASE)
    : null;
  if (since >= -FLASH_RISE) {
    for (let col = 0; col < GRID_COLS; col += 1) {
      const passed = since - sweepReach(col);
      [1, 3, 5].forEach((row) => {
        const i = index(col, row);
        if (cells[i] !== 'dot') cells[i] = flash(cells[i], passed);
      });
    }
  }
  return { cells, sweep };
};

// Intro: the main branch grows from left to right square by square, each
// square springing in. Then, one after another, each child branch's connector
// appears and the branch grows from it to the right edge.
const BRANCH_GROW_STEP = 60;
const BRANCH_ROWS = [
  { row: 1, from: 0, at: 200 },
  { row: 3, from: 3, at: 560, line: 0 },
  { row: 5, from: 5, at: 760, line: 1 },
];
const branchesIntro = (t) => {
  const cells = empty();
  const lines = BRANCH_LINES.map(() => 0);
  BRANCH_ROWS.forEach(({ row, from, at, line }) => {
    if (line !== undefined && t >= at - 80) lines[line] = 1;
    for (let col = from; col < GRID_COLS; col += 1) {
      const age = t - (at + (col - from) * BRANCH_GROW_STEP);
      if (age >= 0) cells[index(col, row)] = age < POP_TIME ? 'pop66' : 66;
    }
  });
  return { cells, sweep: null, lines };
};
const BRANCHES_INTRO_END = 760 + 4 * BRANCH_GROW_STEP + POP_TIME + 200;

// Scenes with their own intro, and when their loop starts (ms after opening).
export const INTRO_END = {
  primary: SPLIT_START + 6 * SPLIT_STEP,
  polling: POLLING_INTRO_END,
  zero: ZERO_INTRO_END,
  branches: BRANCHES_INTRO_END,
};

// Every popup has its own intro. Squares springing in during an intro grow
// less than in the loops: 'pop', 'pop66' and 'pop20' become their intro
// variants (106 % instead of 115 %).
const INTROS = {
  primary: primaryIntro,
  polling: pollingIntro,
  zero: zeroIntro,
  branches: branchesIntro,
};
const INTRO_POPS = { pop: 'ipop', pop66: 'ipop66', pop20: 'ipop20' };
export const introFrame = (scene, t) => {
  const frame = INTROS[scene](t);
  return { ...frame, cells: frame.cells.map((value) => INTRO_POPS[value] ?? value) };
};

export const SCENES = { primary, polling, zero, branches };

export const STATIC_SWEEP = { branches: 123 };
