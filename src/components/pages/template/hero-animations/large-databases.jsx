'use client';

import {
  cancelFrame,
  cubicBezier,
  domAnimation,
  frame,
  LazyMotion,
  m,
  mix,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'framer-motion';
import PropTypes from 'prop-types';
import { useEffect, useMemo } from 'react';
import { useInView } from 'react-intersection-observer';

// When everything happens and with which curve. Every clip has a start and a duration in ms and
// a cubic bezier; the scene below is a function of the time and this file, so it can be stopped
// at any moment.
import TIMELINE from './large-databases-timeline.json';

// The scene is one inline SVG at the design size of the static illustration
// (public/images/pages/use-cases/large-databases.svg), so it scales as a whole and renders on
// the server. With reduced motion it shows the static design: a restore point picked in the
// history, with its tag.
const STAGE = { width: 576, height: 300 };

// Squares are data. Only production sends them into storage; the read replica and staging stay
// connected and never move, as part of the diagram. `lineY` is the center of the 1px line from
// the card to the storage.
const CARDS = {
  production: { y: 28.5, lineY: 68.5, title: 'Production', role: 'read-write' },
  replica: { y: 124.5, lineY: 164.5, title: 'Read replica', role: 'analytics' },
  staging: { y: 220.5, lineY: 260.5, title: 'Staging', role: 'branch' },
};
const CARD = { x: 0.5, width: 183, height: 79 };
const LINE = { x1: 187.25, x2: 304.5 };
const STORAGE = { x: 308.5, y: 28.5, width: 267, height: 271 };
// "no data copied" is about the read replica and staging, so it sits halfway between their lines
// and a dashed leader ties it to both. The static SVG has it on the line of the replica.
const NOTE = { x: 191, y: 203, width: 110, height: 18 };
const NOTE_LEADER = [
  `M245.5 ${NOTE.y}V${CARDS.replica.lineY + 0.5}`,
  `M245.5 ${NOTE.y + NOTE.height}V${CARDS.staging.lineY - 0.5}`,
].join('');

// The history grid. Each column is the database at one moment, from the oldest on the left to
// "now" on the right.
const GRID = { x: 340, y: 119, columns: 13, rows: 8, cell: 12, pitch: 16 };
const NOW = GRID.columns - 1;
const RESTORE_POINT = 7;
// The light column runs one step past the restore point and then comes back to it.
const SCRUB_END = RESTORE_POINT - 1;

const COLOR = {
  black: '#000000',
  border: '#303236',
  line: '#61646B',
  cell: '#303236',
  light: '#E4F1EB',
  damage: '#FF5645',
  green: '#34D59A',
};

// The clips of the writes, in order. Each write adds a column to the history, so the history
// moves left by one column with each of them.
const GOOD_WRITES = ['write-1', 'write-2'];
const BAD_WRITES = ['bad-1', 'bad-2', 'bad-3', 'bad-4', 'bad-5'];
const WRITES = [...GOOD_WRITES, ...BAD_WRITES];
const SHIFTS = WRITES.map((_, index) => `shift-${index + 1}`);
// Rows that a bad migration breaks, one list per bad write. It starts right after the restore
// point and spreads until somebody notices.
const DAMAGE = [[2], [3], [2, 5], [0, 3, 5, 6], [1, 2, 4, 6, 7]];
const FIRST_DAMAGED = GRID.columns + GOOD_WRITES.length;
// All the columns of one cycle: the ones on screen at the start and the ones that come in. At the
// end the columns on screen are all clean again, as at the start, so the loop has no seam.
const COLUMNS = Array.from({ length: GRID.columns + WRITES.length }, (_, index) => index);

// The center of a write goes from one end of the line to the other.
const WRITE_SIZE = 7;
const WRITE_X = { from: LINE.x1, to: LINE.x2 };
// The light on the line takes 40% of its length and passes it from end to end.
const SIGNAL_OFFSET = { from: 0.4, to: -1 };
const TAG_OFFSET = 36;
const TAG_SCRUB_END = (SCRUB_END - RESTORE_POINT) * GRID.pitch;
const PRESS_SCALE = 0.95;
// How fast the light covers a broken cell as it runs over it, in ms.
const COVER_MS = 50;

const clamp = (value) => Math.min(Math.max(value, 0), 1);
const lerp = (from, to, progress) => from + (to - from) * progress;
const blend = (from, to, progress) => {
  if (progress <= 0) return from;
  if (progress >= 1) return to;
  return mix(from, to)(progress);
};
const easeOut = cubicBezier(0, 0, 0.2, 1);

// How far a clip is at a given time, from 0 to 1, after its curve.
const createClip = ({ start, duration, ease, stagger = 0 }) => {
  const curve = cubicBezier(...ease);

  return (time, index = 0) => {
    const progress = clamp((time - start - index * stagger) / Math.max(duration, 1));
    return progress === 0 || progress === 1 ? progress : curve(progress);
  };
};

// Turns the timeline into a function that returns everything that changes in the scene at a
// given time.
const createScene = ({ duration, trail, write, pop, clips }) => {
  const clip = Object.fromEntries(
    Object.entries(clips).map(([name, values]) => [name, createClip(values)])
  );

  // The light jumps from column to column; the curves of its clips only set the rhythm.
  const getHead = (time) => {
    const shift = SHIFTS.filter((name) => time > 0 && time >= clips[name].start).length;
    const position =
      NOW +
      (SCRUB_END - NOW) * clip.scrub(time) +
      (RESTORE_POINT - SCRUB_END) * clip['step-back'](time) +
      (NOW - RESTORE_POINT) * clip.return(time);

    return shift + Math.min(Math.round(position), NOW);
  };

  // When the light is on each column.
  const runs = COLUMNS.map(() => []);
  let previousHead = null;
  for (let time = 0; time <= duration; time += 1) {
    const head = getHead(time);
    if (head !== previousHead) runs[head].push({ from: time, to: time });
    runs[head].at(-1).to = time;
    previousHead = head;
  }

  // A column lights up at once and fades slowly, so a fast run leaves a trail behind it.
  const getLight = (column, time) =>
    runs[column].reduce((light, { from, to }) => {
      if (time < from) return light;
      if (time > to) return Math.max(light, 1 - easeOut(clamp((time - to) / trail.out)));
      return Math.max(light, from === 0 ? 1 : clamp((time - from) / trail.in));
    }, 0);

  // A write grows as it leaves the start of the line. At the end it slows down and shrinks in one
  // move, half of it before the clip ends and half after, so it is gone exactly at the end of the
  // line and keeps its speed until then.
  const getWrite = (name, time) => {
    const { start, duration: length } = clips[name];
    const brake = Math.min(write.out / 2, length);
    const brakeStart = start + length - brake;
    const exit = clamp((time - brakeStart) / (2 * brake));
    const distance = (1 - clip[name](Math.min(time, brakeStart))) * (1 - exit) ** 2;

    return {
      x: lerp(WRITE_X.to, WRITE_X.from, distance),
      scale: Math.min(easeOut(clamp((time - start) / write.in)), 1 - exit),
    };
  };

  // Broken cells come in a little larger and settle once their column is in place.
  const getPop = (damageIndex, time) => {
    const shift = clips[SHIFTS[GOOD_WRITES.length + damageIndex]];
    if (!shift) return 1;
    return lerp(pop.scale, 1, easeOut(clamp((time - shift.start - shift.duration) / pop.duration)));
  };

  // Damage shows on the column being written, but the light covers it as it runs back.
  const getCover = (column, time) =>
    runs[column].reduce((cover, { from, to }) => {
      if (from < clips.scrub.start || time < from) return cover;
      return Math.max(cover, clamp((time - from) / COVER_MS) - clamp((time - to) / COVER_MS));
    }, 0);

  return (time) => {
    const shift = SHIFTS.reduce((sum, name) => sum + clip[name](time), 0);
    const tagIn = clip['tag-in'](time);
    const tagOut = clip['tag-out'](time);
    const recovery = blend(COLOR.border, COLOR.light, clip.recover(time));

    return {
      productionBorder: blend(recovery, COLOR.border, clip.settle(time)),
      writes: WRITES.map((name) => getWrite(name, time)),
      signalOffset: lerp(SIGNAL_OFFSET.from, SIGNAL_OFFSET.to, clip.signal(time)),
      historyX: -shift * GRID.pitch,
      columns: COLUMNS.map((column) => {
        const position = column - shift;
        const damageIndex = column - FIRST_DAMAGED;

        return {
          // A column fades as it passes the edge of the grid
          opacity: clamp(1 - Math.max(-position, position - NOW)),
          light: getLight(column, time),
          damage:
            damageIndex < 0
              ? 0
              : (1 - clip.clear(time, damageIndex)) * (1 - getCover(column, time)),
          damageColor: blend(COLOR.damage, COLOR.light, clip.flash(time, damageIndex)),
          // A stroke of the same color makes every cell grow from its own center
          damageStroke: damageIndex < 0 ? 0 : GRID.cell * (getPop(damageIndex, time) - 1),
        };
      }),
      // The tag comes in over the far end of the light's run and steps back together with it
      tagX:
        lerp(TAG_OFFSET, TAG_SCRUB_END, tagIn) -
        TAG_SCRUB_END * clip['step-back'](time) +
        TAG_OFFSET * tagOut,
      tagOpacity: clamp(tagIn) * (1 - clamp(tagOut)),
      tagScale: lerp(lerp(1, PRESS_SCALE, clip.press(time)), 1, clip.release(time)),
    };
  };
};

const getCellsPath = (rows) =>
  rows.map((row) => `M0 ${row * GRID.pitch}h${GRID.cell}v${GRID.cell}h-${GRID.cell}z`).join('');
const COLUMN_PATH = getCellsPath(Array.from({ length: GRID.rows }, (_, row) => row));
const DAMAGE_PATHS = DAMAGE.map(getCellsPath);

const getColumnTransform = (column) => `translate(${GRID.x + column * GRID.pitch} ${GRID.y})`;

const Card = ({ y, title, role, border = COLOR.border }) => (
  <g>
    <m.rect
      x={CARD.x}
      y={y}
      width={CARD.width}
      height={CARD.height}
      fill={COLOR.black}
      style={{ stroke: border }}
    />
    <text className="font-sans text-base tracking-extra-tight" x="20" y={y + 37.5} fill="#FAFAFA">
      {title}
    </text>
    <text className="font-mono text-xs tracking-extra-tight" x="20" y={y + 57.5} fill="#94979E">
      {role}
    </text>
  </g>
);

Card.propTypes = {
  y: PropTypes.number.isRequired,
  title: PropTypes.string.isRequired,
  role: PropTypes.string.isRequired,
  border: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
};

const Write = ({ scene, index }) => {
  const x = useTransform(scene, ({ writes }) => writes[index].x);
  const scale = useTransform(scene, ({ writes }) => writes[index].scale);

  return (
    <m.rect
      x={-WRITE_SIZE / 2}
      y={CARDS.production.lineY - WRITE_SIZE / 2}
      width={WRITE_SIZE}
      height={WRITE_SIZE}
      fill={index < GOOD_WRITES.length ? COLOR.light : COLOR.damage}
      style={{ x, scale }}
    />
  );
};

Write.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

const Column = ({ scene, index }) => {
  const opacity = useTransform(scene, ({ columns }) => columns[index].opacity);
  const light = useTransform(scene, ({ columns }) => columns[index].light);
  const damage = useTransform(scene, ({ columns }) => columns[index].damage);
  const damageColor = useTransform(scene, ({ columns }) => columns[index].damageColor);
  const damageStroke = useTransform(scene, ({ columns }) => columns[index].damageStroke);
  const damagePath = DAMAGE_PATHS[index - FIRST_DAMAGED];

  return (
    <g transform={getColumnTransform(index)}>
      <m.g style={{ opacity }}>
        <path d={COLUMN_PATH} fill={COLOR.cell} />
        <m.path d={COLUMN_PATH} fill={COLOR.light} style={{ opacity: light }} />
        {damagePath && (
          <m.path
            d={damagePath}
            style={{
              opacity: damage,
              fill: damageColor,
              stroke: damageColor,
              strokeWidth: damageStroke,
            }}
          />
        )}
      </m.g>
    </g>
  );
};

Column.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

const RestoreTag = () => (
  <>
    <rect x="430" y="91" width="56" height="17" fill={COLOR.light} />
    <text
      className="font-mono text-[11px] font-medium tracking-extra-tight"
      x="436"
      y="103"
      fill={COLOR.black}
    >
      restore
    </text>
  </>
);

// The whole picture at the moment `time` holds.
export const LargeDatabasesScene = ({ time, timeline }) => {
  const getScene = useMemo(() => createScene(timeline), [timeline]);
  const scene = useTransform(time, getScene);
  const productionBorder = useTransform(scene, (values) => values.productionBorder);
  const signalOffset = useTransform(scene, (values) => values.signalOffset);
  const historyX = useTransform(scene, (values) => values.historyX);
  const tagX = useTransform(scene, (values) => values.tagX);
  const tagOpacity = useTransform(scene, (values) => values.tagOpacity);
  const tagScale = useTransform(scene, (values) => values.tagScale);

  return (
    <LazyMotion features={domAnimation}>
      <svg
        className="block h-auto w-full"
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        fill="none"
        textRendering="geometricPrecision"
        aria-hidden
      >
        <clipPath id="large-databases-write">
          <rect
            x={CARD.x + CARD.width + 0.5}
            y={CARDS.production.lineY - 10}
            width={STORAGE.x - CARD.x - CARD.width - 1}
            height="20"
          />
        </clipPath>

        {/* Compute */}
        <text className="font-mono text-xs font-medium" x="0" y="10" fill="#797D86">
          COMPUTE
        </text>
        <Card {...CARDS.production} border={productionBorder} />
        <Card {...CARDS.replica} />
        <Card {...CARDS.staging} />

        {/* Connections */}
        {Object.values(CARDS).map(({ lineY }) => (
          <rect
            x={LINE.x1}
            y={lineY - 0.5}
            width={LINE.x2 - LINE.x1}
            height="1"
            fill={COLOR.line}
            key={lineY}
          />
        ))}
        <path d={NOTE_LEADER} stroke={COLOR.line} strokeDasharray="3 3" />
        <rect {...NOTE} fill={COLOR.border} />
        <text
          className="font-mono text-xs font-medium tracking-extra-tight"
          x={NOTE.x + 6}
          y={NOTE.y + 13}
          fill="#94979E"
        >
          no data copied
        </text>

        {/* Storage */}
        <rect {...STORAGE} fill="#242628" fillOpacity="0.5" />
        <rect {...STORAGE} stroke={COLOR.line} strokeDasharray="3 3" />
        <path
          d="M337.738 42.005V58l-6.141-5.433v5.327H322V42zm-13.809 13.96h5.74v-7.631l6.141 5.433v-9.834l-11.88-.003z"
          fill={COLOR.green}
        />
        <text className="font-sans text-sm tracking-extra-tight" x="346" y="56" fill="#C9CBCF">
          Shared storage
        </text>
        <text
          className="font-mono text-xs tracking-extra-tight"
          x="561.7"
          y="55"
          fill="#797D86"
          textAnchor="end"
        >
          multi-TB
        </text>
        <rect
          x="320.5"
          y="72.5"
          width="243"
          height="215"
          fill={COLOR.black}
          stroke={COLOR.border}
        />

        {/* Writes, and the restore on its way to production: a light on the line, because
            nothing is copied back */}
        <g className="motion-reduce:hidden" clipPath="url(#large-databases-write)">
          {WRITES.map((name, index) => (
            <Write scene={scene} index={index} key={name} />
          ))}
          <m.line
            x1={STORAGE.x}
            x2={CARD.x + CARD.width}
            y1={CARDS.production.lineY}
            y2={CARDS.production.lineY}
            stroke={COLOR.light}
            pathLength="1"
            strokeDasharray="0.4 2"
            style={{ strokeDashoffset: signalOffset }}
          />
        </g>

        {/* History */}
        <g className="motion-reduce:hidden">
          <m.g style={{ x: historyX }}>
            {COLUMNS.map((index) => (
              <Column scene={scene} index={index} key={index} />
            ))}
          </m.g>
          <m.g style={{ x: tagX, opacity: tagOpacity, scale: tagScale }}>
            <RestoreTag />
          </m.g>
        </g>
        {/* The static design. CSS picks it, so it is right from the first paint */}
        <g className="hidden motion-reduce:block">
          {COLUMNS.slice(0, GRID.columns).map((index) => (
            <path
              d={COLUMN_PATH}
              fill={index === RESTORE_POINT ? COLOR.light : COLOR.cell}
              transform={getColumnTransform(index)}
              key={index}
            />
          ))}
          <RestoreTag />
        </g>
        <text className="font-mono text-xs tracking-extra-tight" x="340" y="267" fill="#797D86">
          history
        </text>
        <text
          className="font-mono text-xs tracking-extra-tight"
          x="542.9"
          y="267"
          fill="#797D86"
          textAnchor="end"
        >
          now
        </text>
      </svg>
    </LazyMotion>
  );
};

LargeDatabasesScene.propTypes = {
  time: PropTypes.object.isRequired,
  timeline: PropTypes.shape({
    duration: PropTypes.number.isRequired,
    trail: PropTypes.shape({ in: PropTypes.number, out: PropTypes.number }).isRequired,
    write: PropTypes.shape({ in: PropTypes.number, out: PropTypes.number }).isRequired,
    pop: PropTypes.shape({ scale: PropTypes.number, duration: PropTypes.number }).isRequired,
    clips: PropTypes.objectOf(
      PropTypes.shape({
        start: PropTypes.number.isRequired,
        duration: PropTypes.number.isRequired,
        ease: PropTypes.arrayOf(PropTypes.number).isRequired,
        stagger: PropTypes.number,
      })
    ).isRequired,
  }).isRequired,
};

const LargeDatabases = ({ alt }) => {
  const prefersReducedMotion = useReducedMotion();
  const [ref, isInView] = useInView({ threshold: 0.2 });
  const time = useMotionValue(0);
  const isPlaying = !prefersReducedMotion && isInView;

  // The browser gives no frames to a hidden tab, so the time stops there by itself.
  useEffect(() => {
    if (!isPlaying) return undefined;

    const tick = ({ delta }) => time.set((time.get() + delta) % TIMELINE.duration);
    frame.update(tick, true);

    return () => cancelFrame(tick);
  }, [isPlaying, time]);

  return (
    <div className="pointer-events-none w-full select-none" ref={ref} role="img" aria-label={alt}>
      <LargeDatabasesScene time={time} timeline={TIMELINE} />
    </div>
  );
};

LargeDatabases.propTypes = { alt: PropTypes.string.isRequired };

export default LargeDatabases;
