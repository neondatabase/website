'use client';

import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import { useMedia } from 'react-use';

import { cn } from 'utils/cn';

import DemoCursor, { MOVE_EASE } from './demo-cursor';

// "Hero alt C — Live query", from the Neon Website 3.5 Figma frames C01–C09.
// One row of a table, open in two apps on Lakebase Postgres. Alex edits the
// price, Sam the status, Alex the number; every keystroke reaches the other
// app live, marked with the editor's presence.
//
// Desktop draws the 1344 × 320 Figma frame; below 1024 px the two apps stack
// on a 448 px stage. Both scale down with the container. Coordinates inside
// an app are Figma pixels relative to that app.

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
// Hover: a softer ease-out, starting 600 ms into the 900 ms aim, when the
// cursor reaches the cell.
const HOVER_EASE = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';
const HOVER_DELAY = 600;
// Each keystroke reaches the other app a moment later, through the database.
const SYNC_MS = 90;

const PEOPLE = {
  alex: {
    name: 'Alex',
    color: '#34d59a',
    tint: 'rgba(52,213,154,0.08)',
    presence: 'rgba(52,213,154,0.1)',
    // Aim spots (price, num) sit on the cell, where the click lands. Watch
    // spots (status) stop just under the cell, 12 px below its edge: close,
    // but off the field, so the watcher never looks like the one typing.
    spots: { price: [378, 168], status: [266, 188], num: [194, 168] },
    // A small, slow idle drift; each person has their own, so they never
    // sway in step.
    wander: { x: [0, 4, 1, -3, 0], y: [0, -2, 2, 1, 0], duration: 7 },
  },
  sam: {
    name: 'Sam',
    color: '#ade0eb',
    tint: 'rgba(173,224,235,0.08)',
    presence: 'rgba(173,224,235,0.1)',
    // Aim: status. Watch: price and num.
    spots: { price: [318, 188], status: [246, 168], num: [150, 188] },
    wander: { x: [0, -3, -1, 3, 0], y: [0, 2, -2, -1, 0], duration: 8 },
  },
};
// Cursor moves: 1 s on a sine-shaped ease-in-out. It peaks at 1.8× the
// average speed (a strong ease-in-out reaches 2.9×), so the cursor glides
// instead of rushing through the middle and braking.
const CURSOR_EASE = 'cubic-bezier(0.45, 0, 0.55, 1)';
// [duration, delay] of a cursor move, in seconds.
const MOVE = [1, 0];

// The two apps. `x` is where a column's text starts; `skeleton` is the width
// of the blurred placeholder in the rows around the live one.
const APPS = {
  alex: [
    { key: 'id', x: 26, skeleton: 24, muted: true },
    { key: 'store', x: 66, skeleton: 51, text: 'store' },
    { key: 'num', x: 150, skeleton: 34 },
    { key: 'status', x: 226, skeleton: 56 },
    { key: 'price', x: 318, skeleton: 49 },
  ],
  sam: [
    { key: 'store', x: 26, skeleton: 58, text: 'store' },
    { key: 'num', x: 110, skeleton: 40 },
    { key: 'status', x: 186, skeleton: 63 },
    { key: 'price', x: 278, skeleton: 56 },
    { key: 'cur', x: 370, skeleton: 30, text: 'USD', muted: true },
  ],
};
// Highlight boxes around a cell: hover and presence are 10 px left of the
// text, the edit box 8 px.
const BOX_WIDTH = { num: 76, status: 92, price: 92 };
// Placeholder rows by slot (the top of their bars). They fade with distance
// from the live row, whose own slot (156) shows text instead. Slots above and
// below the frame are empty; the end-of-loop scroll brings them in.
const SKELETON_SLOTS = [36, 96, 156, 216, 276, 336];
const SKELETON_OPACITY = { 36: 0.35, 96: 0.7, 216: 0.7, 276: 0.35 };
const ROW_LINES = [69, 129, 189, 249, 309];
const lineOpacity = (top) => (top >= 69 && top <= 249 ? 1 : 0);
// At the end of a loop the table scrolls up one row.
const ROW_PITCH = 60;
const SCROLL_MS = 600;
const FIRST_ROW_ID = 23;

const BASE = { price: '$52.00', status: 'shipped', num: '1046' };

// Typing: one step per keystroke; the last one holds a little longer.
const keystrokes = (by, cell, texts) =>
  texts.map((text, i) => ({
    id: `type-${cell}-${i + 1}`,
    duration: i === texts.length - 1 ? 450 : 150,
    edit: { by, cell },
    typing: true,
    values: { [cell]: text },
  }));

// Each step patches the one before it. A click lasts one step.
// Every edit runs the same way: the editor aims and clicks the cell; the other
// app highlights it at once; the other person's cursor comes over to watch;
// only then does the editor type. After a commit there is a pause before the
// next edit starts.
const edit = ({ by, watcher, cell, typed, pause = null }) => [
  ...(pause ? [{ id: `pause-${cell}`, ...pause }] : []),
  // The cell lights up as the cursor reaches it, before the move settles.
  {
    id: `aim-${cell}`,
    duration: 1000,
    [by]: cell,
    moving: by,
    committed: null,
    hover: { by, cell, delay: HOVER_DELAY },
  },
  { id: `dwell-${cell}`, duration: 300 },
  // The click selects the cell; the other app highlights it right away.
  { id: `select-${cell}`, duration: 450, hover: null, edit: { by, cell }, click: by },
  // The other person notices and moves over to watch.
  { id: `watch-${cell}`, duration: 1000, [watcher]: cell, moving: watcher },
  ...keystrokes(by, cell, typed),
];

const SCRIPT = [
  // The loop starts where it ends: both cursors on the number cells.
  { id: 'rest', duration: 900, alex: 'num', sam: 'num', values: BASE, scroll: false },
  // C02–C04: Alex changes the price; Sam watches it arrive.
  ...edit({ by: 'alex', watcher: 'sam', cell: 'price', typed: ['$', '$4', '$48'] }),
  {
    id: 'commit-price',
    duration: 700,
    edit: null,
    typing: false,
    committed: { by: 'alex', cell: 'price' },
    values: { price: ['$48', '.00'] },
  },
  // C05–C07: after a pause Sam changes the status; Alex watches.
  ...edit({
    by: 'sam',
    watcher: 'alex',
    cell: 'status',
    typed: ['p', 'pa', 'pai', 'paid'],
    pause: { duration: 500 },
  }),
  {
    id: 'commit-status',
    duration: 700,
    edit: null,
    typing: false,
    committed: { by: 'sam', cell: 'status' },
  },
  // C08: after a pause Alex changes the number; Sam comes over again.
  ...edit({
    by: 'alex',
    watcher: 'sam',
    cell: 'num',
    typed: ['1', '10', '104', '1042'],
    pause: { duration: 500 },
  }),
  {
    id: 'commit-num',
    duration: 500,
    edit: null,
    typing: false,
    committed: { by: 'alex', cell: 'num' },
  },
  // C09: hold, then the table scrolls up one row. The edited row rises into
  // the placeholders and the next order takes the live slot with the starting
  // values. It lands exactly on the starting layout, so the next loop runs on
  // without a cut; the cursors stay put.
  { id: 'hold', duration: 1300 },
  { id: 'scroll', duration: 800, committed: null, scroll: true },
];

const TIMELINE = SCRIPT.reduce((frames, { values, ...patch }) => {
  const previous = frames[frames.length - 1] ?? {
    hover: null,
    edit: null,
    committed: null,
    typing: false,
    values: BASE,
  };
  // A click and a move each last one step.
  frames.push({
    ...previous,
    click: null,
    moving: null,
    ...patch,
    values: { ...previous.values, ...values },
  });
  return frames;
}, []);

// Holds a value back for `delay` ms: what the other app sees.
const useLagged = (value, delay) => {
  const [lagged, setLagged] = useState(value);
  useEffect(() => {
    const timeout = window.setTimeout(() => setLagged(value), delay);
    return () => window.clearTimeout(timeout);
  }, [value, delay]);
  return lagged;
};

const CellValue = ({ value, caret }) => {
  const [text, suffix] = Array.isArray(value) ? value : [value];
  return (
    <span className="inline-flex items-center whitespace-pre">
      {text}
      {/* A formatting suffix (".00" on commit) sharpens in. */}
      {suffix && (
        <span className="animate-realtime-hero-suffix motion-reduce:animate-none">{suffix}</span>
      )}
      {caret && <span className="ml-px h-4 w-px bg-[#fafafa]" />}
    </span>
  );
};

CellValue.propTypes = {
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.arrayOf(PropTypes.string)]).isRequired,
  caret: PropTypes.bool.isRequired,
};

// One app: skeleton rows around the live row, the editor's highlights and
// its user's cursor.
const App = ({ owner, frame, remote, rowId, reducedMotion, className }) => {
  const person = PEOPLE[owner];
  const { scroll } = frame;
  // Everything in the table fades on the scroll's own curve, so moving and
  // fading read as one motion. Outside the scroll, changes snap: the layout
  // it lands on is the starting one.
  const scrollFade = scroll ? `opacity ${SCROLL_MS}ms ${MOVE_EASE}` : 'none';
  const shift = scroll ? ROW_PITCH : 0;
  // The other person's edits arrive a moment later.
  const actor = frame.edit?.by ?? frame.committed?.by;
  const seen = actor && actor !== owner ? remote : frame;
  const spot = reducedMotion ? 'num' : frame[owner];
  const [x, y] = person.spots[spot];

  return (
    <div className={cn('absolute', className)}>
      <div className="relative h-80 lg:-top-15" style={{ width: owner === 'alex' ? 416 : 432 }}>
        <div
          className="absolute inset-0"
          style={{
            translate: `0 ${reducedMotion ? 0 : -shift}px`,
            transition: scroll ? `translate ${SCROLL_MS}ms ${MOVE_EASE}` : 'none',
          }}
        >
          {ROW_LINES.map((top) => (
            <span
              className="absolute inset-x-0 h-px bg-[#18191b]"
              style={{ top, opacity: lineOpacity(top - shift), transition: scrollFade }}
              key={top}
            />
          ))}
          {SKELETON_SLOTS.map((top) =>
            APPS[owner].map(({ key, x: left, skeleton }) => (
              <span
                className="absolute h-2 bg-[#1c1d1f]"
                style={{
                  top,
                  left,
                  width: skeleton,
                  opacity: SKELETON_OPACITY[top - shift] ?? 0,
                  transition: scrollFade,
                }}
                key={`${top}-${key}`}
              />
            ))
          )}
          {/* The next order, one row down: it sharpens in as the table scrolls
            it into the live slot. With reduced motion it fades in in place. */}
          {APPS[owner].map(({ key, x: left, text, muted }) => (
            <span
              className={cn(
                'absolute font-mono text-xs leading-4 whitespace-nowrap',
                muted ? 'text-[#61646b]' : 'text-[#c9cbcf]'
              )}
              style={{
                top: 152 + (reducedMotion ? 0 : ROW_PITCH),
                left,
                opacity: scroll ? 1 : 0,
                transition: scrollFade,
              }}
              key={`next-${key}`}
            >
              {key === 'id' ? rowId + 1 : (BASE[key] ?? text)}
            </span>
          ))}

          {APPS[owner].map(({ key, x: left, text, muted }) => {
            const editable = key in BASE;
            const editing = frame.edit?.by === owner && frame.edit.cell === key;
            const hovered = frame.hover?.by === owner && frame.hover.cell === key;
            const live = seen.edit && seen.edit.by !== owner && seen.edit.cell === key;
            // After a commit the highlight fades out in the editor's colour.
            const presenceBy = PEOPLE[(live ? seen.edit : seen.committed)?.by ?? owner];
            const boxWidth = BOX_WIDTH[key];

            return (
              <div key={key}>
                {editable && (
                  <>
                    {/* Hover, then the editor's own box, then the other
                      person's presence: each fades in and out faster. The
                      hover comes in softly as the cursor arrives. */}
                    <span
                      className={cn(
                        'absolute top-36 h-8 bg-[#1c1d1e]',
                        hovered ? 'opacity-100' : 'opacity-0'
                      )}
                      style={{
                        left: left - 10,
                        width: boxWidth,
                        transition: hovered
                          ? `opacity 250ms ${HOVER_EASE} ${frame.hover.delay ?? 0}ms`
                          : `opacity 100ms ${EASE_OUT}`,
                      }}
                    />
                    <span
                      className={cn(
                        'absolute top-36 h-8 border transition-[opacity,scale] motion-reduce:scale-100',
                        editing
                          ? 'scale-100 opacity-100 duration-150'
                          : 'scale-97 opacity-0 duration-100'
                      )}
                      style={{
                        left: left - 8,
                        width: boxWidth - 4,
                        borderColor: person.color,
                        backgroundColor: person.tint,
                        transitionTimingFunction: EASE_OUT,
                      }}
                    />
                    <span
                      className={cn(
                        'absolute top-36 h-8 transition-opacity',
                        live ? 'opacity-100 duration-150' : 'opacity-0 duration-100'
                      )}
                      style={{
                        left: left - 10,
                        width: boxWidth,
                        backgroundColor: presenceBy.presence,
                        boxShadow: `inset 2px 0 ${presenceBy.color}`,
                        transitionTimingFunction: EASE_OUT,
                      }}
                    />
                    {/* While someone else edits the cell, it carries their name
                      tag, so it reads as their change, not yours. The tag
                      and the highlight come and go together: in at the
                      click, out at the commit. */}
                    <span
                      className={cn(
                        'absolute top-[130px] h-3.5 origin-bottom-left px-1 font-mono text-[10px] leading-3.5 font-medium whitespace-nowrap text-[#0c0d0d] transition-[opacity,scale] motion-reduce:scale-100',
                        live
                          ? 'scale-100 opacity-100 duration-150'
                          : 'scale-90 opacity-0 duration-100'
                      )}
                      style={{
                        left: left - 10,
                        backgroundColor: presenceBy.color,
                        transitionTimingFunction: EASE_OUT,
                      }}
                    >
                      {presenceBy.name}
                    </span>
                  </>
                )}
                {/* The live row; it fades into a placeholder as it scrolls up. */}
                <span
                  className={cn(
                    'absolute top-38 font-mono text-xs leading-4 whitespace-nowrap',
                    muted && 'text-[#61646b]',
                    !muted && (editing || live ? 'text-[#fafafa]' : 'text-[#c9cbcf]')
                  )}
                  style={{
                    left,
                    opacity: scroll ? 0 : 1,
                    transition: scroll ? scrollFade : `color 150ms ${EASE_OUT}`,
                  }}
                >
                  {editable ? (
                    <CellValue
                      value={seen.values[key]}
                      // Only the field being typed in has a caret; the other
                      // app shows the highlight and the letters arriving.
                      caret={editing && frame.typing}
                    />
                  ) : key === 'id' ? (
                    rowId
                  ) : (
                    text
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {/* Edge fades, as in the Figma frame. */}
        <span className="absolute inset-x-0 top-0 h-[90px] bg-linear-to-b from-[#131415] to-[#131415]/0" />
        <span className="absolute inset-x-0 bottom-0 h-[90px] bg-linear-to-t from-[#131415] to-[#131415]/0" />
        {owner === 'alex' ? (
          <span className="absolute inset-y-0 left-0 w-[100px] bg-linear-to-r from-[#131415]/45 to-[#131415]/0" />
        ) : (
          <span className="absolute inset-y-0 right-0 w-[116px] bg-linear-to-l from-[#131415]/55 to-[#131415]/0" />
        )}

        <DemoCursor
          name={person.name}
          color={person.color}
          x={`${x}px`}
          y={`${y}px`}
          move={MOVE}
          ease={CURSOR_EASE}
          wander={person.wander}
          // It drifts while waiting, watching, and once its click is done
          // (also while typing); it holds still while it moves, aims at a
          // cell and clicks.
          drifting={frame.moving !== owner && frame.hover?.by !== owner && frame.click !== owner}
          clicking={frame.click === owner}
          reducedMotion={reducedMotion}
        />
      </div>
    </div>
  );
};

App.propTypes = {
  owner: PropTypes.oneOf(['alex', 'sam']).isRequired,
  frame: PropTypes.object.isRequired,
  remote: PropTypes.object.isRequired,
  rowId: PropTypes.number.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
  className: PropTypes.string,
};

const NeonMark = () => (
  <svg className="size-6 shrink-0" viewBox="0 0 24 24" fill="none" aria-hidden>
    <path
      d="M23.607.007V24l-9.211-8.15v7.991H0V0zM2.894 20.948h8.609V9.5l9.212 8.15V2.9L2.895 2.895z"
      fill="#37C38F"
    />
  </svg>
);

const HeroDemo = () => {
  // Steps run on forever; every pass through the timeline is one loop, and
  // each loop edits the next order.
  const [tick, setTick] = useState(0);
  const step = tick % TIMELINE.length;
  const rowId = FIRST_ROW_ID + (Math.floor(tick / TIMELINE.length) % 70);
  const reducedMotion = useMedia('(prefers-reduced-motion: reduce)', false);
  const { ref, inView } = useInView({ threshold: 0.2 });
  const frame = TIMELINE[step];
  const remote = useLagged(frame, SYNC_MS);

  // With reduced motion the story still plays, gentler: values and highlights
  // fade, and the cursors stay still.
  useEffect(() => {
    if (!inView) return undefined;
    const timeout = window.setTimeout(() => {
      setTick((current) => current + 1);
    }, frame.duration);
    return () => window.clearTimeout(timeout);
  }, [inView, frame]);

  return (
    <div
      className="@container pointer-events-none w-full overflow-hidden border border-[#1f2022] bg-[#131415] select-none"
      ref={ref}
      role="img"
      aria-label="One table row, open in two apps on Lakebase Postgres. Alex changes the price from $52.00 to $48.00, Sam changes the status from shipped to paid, and Alex changes the number from 1046 to 1042. Each keystroke appears live in the other app."
      data-realtime-hero-phase={frame.id}
    >
      <div className="relative mx-auto h-[calc(320px*var(--s))] w-[calc(1344px*var(--s))] [--s:min(1,tan(atan2(100cqw,1344px)))] lg:h-[calc(448px*var(--s))] lg:w-[calc(448px*var(--s))] lg:[--s:min(1,tan(atan2(100cqw,448px)))]">
        <div
          className="absolute top-0 left-0 h-80 w-[1344px] origin-top-left lg:h-112 lg:w-112"
          style={{ transform: 'scale(var(--s))' }}
          aria-hidden="true"
        >
          <App
            owner="alex"
            frame={frame}
            remote={remote}
            rowId={rowId}
            reducedMotion={reducedMotion}
            className="top-0 left-30 lg:left-3 lg:h-50 lg:overflow-y-clip"
          />
          <div className="absolute top-[146px] left-[553px] flex items-center gap-2.5 lg:top-[210px] lg:left-1/2 lg:-translate-x-1/2">
            <NeonMark />
            <span className="text-2xl leading-7 tracking-[-0.72px] whitespace-nowrap text-[#fafafa]">
              Lakebase Postgres
            </span>
          </div>
          <App
            owner="sam"
            frame={frame}
            remote={remote}
            rowId={rowId}
            reducedMotion={reducedMotion}
            className="top-0 left-[808px] lg:top-62 lg:left-2 lg:h-50 lg:overflow-y-clip"
          />
        </div>
      </div>
    </div>
  );
};

export default HeroDemo;
