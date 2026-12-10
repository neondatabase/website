'use client';

import { useReducedMotion } from 'framer-motion';
import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';

import claudeLogo from 'images/pages/software-factory/mcp-access/claude.svg';
import codexLogo from 'images/pages/software-factory/mcp-access/codex.svg';
import cursorLogo from 'images/pages/software-factory/mcp-access/cursor.svg';
import geminiLogo from 'images/pages/software-factory/mcp-access/gemini.svg';
import noise from 'images/pages/software-factory/mcp-access/noise.png';
import { cn } from 'utils/cn';

// The MCP Server card. Coding agents (their logos) connect through the MCP Server to a
// Neon console: the logos start as a row in the middle and rise to the top, each drawing a
// line into the MCP tag as it goes; then the tag appears, a line runs on to the console,
// and in the console a SELECT returns rows and a DROP TABLE is refused.
//
// It behaves like the videos next to it: it plays once when `isActive` turns on, then
// calls `onEnded` (or starts over if `shouldLoop`). While inactive, it shows the first
// frame (the four logos), the way a paused video shows its poster. A run ends on that
// frame: the picture recedes and the logos of the next run fly in, so it starts over and
// hands over without a jump. With reduced motion it stays on the final picture and hands
// over after a pause.
//
// Everything is laid out on the 324×373 frame from the design and scaled to the card's
// width: `--u` is one design pixel.

const DESIGN_WIDTH = 324;
const u = (value) => `calc(var(--u) * ${value})`;

// The texture from the design: a dot pattern laid over everything in overlay mode, visible
// only in two soft spots, top left and bottom right.
const NOISE_STYLE = {
  backgroundImage: `url(${noise.src})`,
  backgroundSize: `${u(233)} ${u(373)}`,
  backgroundPosition: `${u(-17)} 0`,
  maskImage:
    'radial-gradient(ellipse 62% 48% at 29% 23%, rgb(0 0 0 / 0.5), transparent), radial-gradient(ellipse 46% 42% at 94% 79%, rgb(0 0 0 / 0.3), transparent)',
};

// The "blur" layer from the design: a progressive background blur over the whole frame,
// from nothing a little past the centre to full strength in the bottom right corner. CSS
// has no progressive blur, so it is three stacked blurs, each starting further along.
const BLUR_ANGLE = '141.4deg';
const BLUR_STEPS = [
  { radius: 1, from: 57, to: 70 },
  { radius: 1.5, from: 70, to: 83 },
  { radius: 2, from: 83, to: 96 },
];

// The logos start as a row in the middle of the card and rise straight up into the row at
// the top: all at once, the inner pair faster than the outer one (`pair`, see MOVE_MS).
const LOGOS = [
  { name: 'Claude', src: claudeLogo, x: 41, pair: 'outer' },
  { name: 'Cursor', src: cursorLogo, x: 105, pair: 'inner' },
  { name: 'Codex', src: codexLogo, x: 169, pair: 'inner' },
  { name: 'Gemini', src: geminiLogo, x: 233, pair: 'outer' },
];
const LOGO_SIZE = 50;
const LOGOS_START_Y = (373 - LOGO_SIZE) / 2;
// The design frame has the final picture 9.5px below the middle (62px above it, 43px
// below), so everything in it is shifted up to sit exactly in the centre.
const SHIFT_Y = -9.5;
const LOGOS_END_Y = 62 + SHIFT_Y;

const CONSOLE = { x: 31, y: 230 + SHIFT_Y, width: 262, height: 100 };
const LINES = [
  {
    key: 'select',
    y: 11,
    text: 'SELECT * FROM requests',
    until: 'rows',
    className: 'text-white',
    prompt: 'text-[#E4F1EB]',
  },
  { key: 'rows', y: 30, text: '48 rows', className: 'text-[#34D59A]' },
  {
    key: 'drop',
    y: 53,
    text: 'DROP TABLE requests',
    until: 'error',
    className: 'text-gray-new-60',
    prompt: 'text-gray-new-40',
  },
  { key: 'error', y: 72, text: 'ERROR: read-only', className: 'text-[#F99D51]' },
];

// The clock ticks often enough for the commands to type one character at a time.
const TICK_MS = 10;
const CHAR_MS = 27;
// How a command paces its typing, as a CSS cubic-bezier: it still takes its length × CHAR_MS
// in all, and linear types at an even pace.
const TYPE_EASE = [0.6, -0.01, 0.62, 0.99];
// How long the logos take to rise, by pair.
const MOVE_MS = { inner: 450, outer: 550 };
const END_HOLD_MS = 3000;
// The curves. The lines rise with the logos on the logos' curve, so they stay attached to
// them, and draw on their own curve. At the end the picture leaves on `leave` and the next
// logos arrive on `arrive`.
const EASE = {
  logos: 'cubic-bezier(0.4, -0.01, 0.15, 1)',
  lines: 'cubic-bezier(0.71, -0.02, 0.5, 0.55)',
  tag: 'cubic-bezier(0.16, 0.33, 0.2, 0.99)',
  tail: 'cubic-bezier(0, 0, 0.2, 1)',
  console: 'cubic-bezier(0.1, 0.31, 0.15, 0.99)',
  leave: 'cubic-bezier(0.7, 0, 0.84, 0)',
  arrive: 'cubic-bezier(0.25, 1, 0.5, 1)',
};

// Each logo draws one line into the MCP tag. The lines start drawing as the logos start to
// rise and take LINE_MS; MCP starts to appear TAG_LEAD_MS before they are in, so the ends of
// the lines and the tag move in together.
const LINE_MS = 600;
const TAG_LEAD_MS = 200;
// At the end the whole picture recedes a little (to LEAVE_SCALE) and fades in LEAVE_MS, and
// the logos of the next run fly in where they start: from ARRIVE_SCALE, fading in, in
// ARRIVE_MS, the inner pair first and the outer one ARRIVE_STAGGER_MS later.
const LEAVE_SCALE = 0.94;
const LEAVE_MS = 350;
const ARRIVE_SCALE = 1.1;
const ARRIVE_MS = 400;
const ARRIVE_STAGGER_MS = 60;

// When each step starts, in ms from the start: the logos rise (`move`) and draw their lines
// (`draw`), MCP appears as the lines come in, then the line to the console runs and the
// console appears. A step shows on the first tick at or after its time. The answer to a
// command comes some time after the command starts, once it is typed (its length × CHAR_MS).
const AT = { move: 300 };
AT.draw = AT.move;
AT.tag = AT.draw + LINE_MS - TAG_LEAD_MS;
AT.tail = AT.tag + 280;
AT.console = AT.tail + 150;
AT.select = AT.console + 80;
AT.rows = AT.select + 850;
AT.drop = AT.rows + 500;
AT.error = AT.drop + 514;
// After a hold the picture leaves (`leave`) and the next logos arrive (`arrive`); the run
// ends as the outer pair is in.
AT.leave = AT.error + END_HOLD_MS;
AT.arrive = AT.leave + 300;
const LINE_AT = { select: AT.select, rows: AT.rows, drop: AT.drop, error: AT.error };
const DURATION_MS = AT.arrive + ARRIVE_STAGGER_MS + ARRIVE_MS;

// The share of a command typed at a share of its typing time, on TYPE_EASE. The curve's x is
// found by halving, as browsers do for CSS curves.
const typedShare = (progress) => {
  if (progress <= 0) return 0;
  if (progress >= 1) return 1;
  const [x1, y1, x2, y2] = TYPE_EASE;
  const at = (t, a, b) => 3 * a * t * (1 - t) ** 2 + 3 * b * t ** 2 * (1 - t) + t ** 3;
  let low = 0;
  let high = 1;
  for (let step = 0; step < 24; step += 1) {
    const middle = (low + high) / 2;
    if (at(middle, x1, x2) < progress) low = middle;
    else high = middle;
  }
  return Math.min(1, Math.max(0, at((low + high) / 2, y1, y2)));
};

// The lines stop 4px short of the tiles, the tag and the console, as in the design, and
// are drawn in the direction the requests travel. A logo's line runs down from it, along
// the bus to the middle and down into the tag. The lines share the bus and the trunk, so
// they are drawn with crisp edges: overlapping anti-aliased copies would make those parts
// look heavier.
//
// The lines rise with the outer logos, so the bus stays one straight line. Until the logos
// rise, the lines sit as far below their place as the logos do (RISE_Y). The inner logos
// rise faster and pull ahead of the bus, so their lines start INNER_REACH higher, behind
// the tile, and stretch down to the bus as the gap grows. That covers a lead of up to one
// tile; a small patch under each inner tile hides the line in the 4px gap. The part behind
// the tile is drawn like the rest, so an inner line comes out from under its tile as it
// draws instead of hanging below it from the start.
const LINE_COLOR = '#797D86';
const RISE_Y = LOGOS_START_Y - LOGOS_END_Y;
const INNER_REACH = LOGO_SIZE;
const LOGO_LINES = LOGOS.map(({ name, x, pair }) => {
  const cx = x + LOGO_SIZE / 2;
  const reach = pair === 'inner' ? INNER_REACH : 0;
  return { key: name, d: `M${cx} ${116 - reach}V134H162V168` };
});
const TAIL = { d: 'M162 203V226', at: AT.tail };

// The MCP tag and the console come down into place as they appear, the way the requests
// travel: each starts this far above its place, in design px.
const APPEAR_DROP = { tag: 6, console: 8 };

// A logo tile at `top`, in design px. Under each inner tile is a patch over the line in the
// gap, in the card's background colour (see products.jsx), measured from the tile's outer
// edge past its 1px border.
const logoTile = ({ name, src, x, pair }, { top, className, style }) => (
  <span
    className={cn(
      'absolute flex items-center justify-center border border-[#303236] bg-[#242628]',
      className
    )}
    style={{ left: u(x), top: u(top), width: u(LOGO_SIZE), height: u(LOGO_SIZE), ...style }}
    key={name}
  >
    <Image className="size-2/3" src={src} width={34} height={34} alt="" />
    {pair === 'inner' && (
      <span
        className="absolute left-1/2 -translate-x-1/2 bg-[#1c2021]"
        style={{ top: 'calc(100% + 1px)', width: u(5), height: u(4) }}
      />
    )}
  </span>
);

const McpAccess = ({ isActive, onEnded, shouldLoop }) => {
  const prefersReducedMotion = useReducedMotion();
  const [elapsed, setElapsed] = useState(null);
  const onEndedRef = useRef(onEnded);
  const shouldLoopRef = useRef(shouldLoop);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    shouldLoopRef.current = shouldLoop;
  }, [shouldLoop]);

  useEffect(() => {
    if (!isActive) {
      setElapsed(null);
      return undefined;
    }

    if (prefersReducedMotion) {
      const timeout = window.setTimeout(() => onEndedRef.current(), DURATION_MS);
      return () => window.clearTimeout(timeout);
    }

    setElapsed(0);
    const interval = window.setInterval(() => {
      // The updater stays pure (React may call it twice); the hand-over happens in the
      // effect below once the time reaches the end.
      setElapsed((value) => {
        const next = (value ?? 0) + TICK_MS;
        if (next < DURATION_MS) return next;
        return shouldLoopRef.current ? 0 : DURATION_MS;
      });
    }, TICK_MS);

    return () => window.clearInterval(interval);
  }, [isActive, prefersReducedMotion]);

  useEffect(() => {
    if (isActive && !prefersReducedMotion && elapsed === DURATION_MS) {
      onEndedRef.current();
    }
  }, [elapsed, isActive, prefersReducedMotion]);

  let time = elapsed ?? 0;
  if (prefersReducedMotion) time = AT.error;
  // At the very start of a run everything snaps back without a transition; the run ended on
  // this same frame, so nothing visibly changes.
  const isResetting = time === 0;
  const transition = isResetting ? 'duration-0' : 'duration-300';
  const isLeaving = time >= AT.leave;

  return (
    <span
      className="@container absolute inset-0 font-mono leading-none"
      style={{ '--u': `calc(100cqw / ${DESIGN_WIDTH})` }}
    >
      {/* The picture. At the end it recedes as a whole and fades out. */}
      <span
        className={cn('absolute inset-0 transition-[opacity,scale]', isResetting && 'duration-0')}
        style={{
          opacity: isLeaving ? 0 : 1,
          scale: `${isLeaving ? LEAVE_SCALE : 1}`,
          transitionDuration: isResetting ? undefined : `${LEAVE_MS}ms`,
          transitionTimingFunction: EASE.leave,
        }}
      >
        <svg
          className="absolute inset-0 size-full"
          viewBox="0 0 324 373"
          fill="none"
          preserveAspectRatio="none"
        >
          <g
            stroke={LINE_COLOR}
            strokeWidth="1"
            shapeRendering="crispEdges"
            transform={`translate(0 ${SHIFT_Y})`}
          >
            {LOGO_LINES.map(({ key, d }) => (
              <path
                className={cn(
                  'transition-[translate,stroke-dashoffset]',
                  isResetting && 'duration-0'
                )}
                d={d}
                vectorEffect="non-scaling-stroke"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={time >= AT.draw ? 0 : 1}
                style={{
                  // In an SVG, px here are design px.
                  translate: `0 ${time >= AT.move ? 0 : RISE_Y}px`,
                  transitionDuration: isResetting ? undefined : `${MOVE_MS.outer}ms, ${LINE_MS}ms`,
                  transitionTimingFunction: `${EASE.logos}, ${EASE.lines}`,
                }}
                key={key}
              />
            ))}
            <path
              className={cn('transition-[stroke-dashoffset]', transition)}
              d={TAIL.d}
              vectorEffect="non-scaling-stroke"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={time >= TAIL.at ? 0 : 1}
              style={{ transitionTimingFunction: EASE.tail }}
            />
          </g>
        </svg>

        {LOGOS.map((logo) =>
          logoTile(logo, {
            top: time >= AT.move ? LOGOS_END_Y : LOGOS_START_Y,
            className: cn('transition-[top]', isResetting && 'duration-0'),
            style: {
              transitionDuration: isResetting ? undefined : `${MOVE_MS[logo.pair]}ms`,
              transitionTimingFunction: EASE.logos,
            },
          })
        )}

        <span
          className={cn(
            'absolute flex items-center justify-center bg-[#E4F1EB] font-medium tracking-[-0.04em] text-black-pure transition-[opacity,scale,translate]',
            transition,
            time >= AT.tag ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
          )}
          style={{
            left: u(135),
            top: u(173 + SHIFT_Y),
            width: u(53),
            height: u(26),
            fontSize: u(14),
            translate: `0 ${time >= AT.tag ? 0 : u(-APPEAR_DROP.tag)}`,
            transitionTimingFunction: EASE.tag,
          }}
        >
          MCP
        </span>

        <span
          className={cn(
            'absolute border border-[#303236] bg-[#131415]/70 backdrop-blur-md transition-[opacity,translate]',
            transition,
            time >= AT.console ? 'opacity-100' : 'opacity-0'
          )}
          style={{
            left: u(CONSOLE.x),
            top: u(CONSOLE.y),
            width: u(CONSOLE.width),
            height: u(CONSOLE.height),
            fontSize: u(13),
            lineHeight: u(17),
            translate: `0 ${time >= AT.console ? 0 : u(-APPEAR_DROP.console)}`,
            transitionTimingFunction: EASE.console,
          }}
        >
          {LINES.map(({ key, y, text, className, prompt, until }) => {
            const since = time - LINE_AT[key];
            // Commands type in, with a cursor that stays until the answer comes; the answers
            // under them show at once.
            let shown = 0;
            if (since >= 0) {
              shown = prompt
                ? Math.floor(text.length * typedShare(since / (text.length * CHAR_MS)) + 1e-6)
                : text.length;
            }
            const hasCursor = Boolean(prompt) && since >= 0 && time < LINE_AT[until];

            return (
              <span key={key}>
                {prompt && (
                  <span
                    className={cn('absolute', prompt, since >= 0 ? 'opacity-100' : 'opacity-0')}
                    style={{ left: u(11), top: u(y) }}
                  >
                    &gt;
                  </span>
                )}
                <span
                  className={cn('absolute whitespace-pre', className)}
                  style={{ left: u(29), top: u(y) }}
                >
                  {text.slice(0, shown)}
                  {hasCursor && (
                    <span
                      className="inline-block bg-gray-new-80 align-text-bottom"
                      style={{ width: u(7), height: u(15), marginLeft: u(1) }}
                    />
                  )}
                </span>
              </span>
            );
          })}
        </span>
      </span>

      {/* The logos of the next run fly in where they start, so the run ends on its first
          frame. */}
      {LOGOS.map((logo) => {
        const isIn = time >= AT.arrive + (logo.pair === 'outer' ? ARRIVE_STAGGER_MS : 0);
        return logoTile(logo, {
          top: LOGOS_START_Y,
          className: cn('transition-[opacity,scale]', isResetting && 'duration-0'),
          style: {
            opacity: isIn ? 1 : 0,
            scale: `${isIn ? 1 : ARRIVE_SCALE}`,
            transitionDuration: isResetting ? undefined : `${ARRIVE_MS}ms`,
            transitionTimingFunction: EASE.arrive,
          },
        });
      })}

      {BLUR_STEPS.map(({ radius, from, to }) => {
        const mask = `linear-gradient(${BLUR_ANGLE}, transparent ${from}%, #000 ${to}%)`;
        const blur = `blur(${u(radius)})`;
        return (
          <span
            className="pointer-events-none absolute inset-0"
            style={{
              backdropFilter: blur,
              WebkitBackdropFilter: blur,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
            key={radius}
          />
        );
      })}

      <span
        className="pointer-events-none absolute inset-0 bg-repeat-x mix-blend-overlay"
        style={NOISE_STYLE}
      />
    </span>
  );
};

McpAccess.propTypes = {
  isActive: PropTypes.bool.isRequired,
  onEnded: PropTypes.func.isRequired,
  shouldLoop: PropTypes.bool.isRequired,
};

export default McpAccess;
