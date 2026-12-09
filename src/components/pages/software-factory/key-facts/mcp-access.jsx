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
// Neon console: the logos start as a 2×2 grid in the middle, line up in a row at the top, lines run from them into the MCP
// tag and on to the console, where a SELECT returns rows and a DROP TABLE is refused.
//
// It behaves like the videos next to it: it plays once when `isActive` turns on, then
// calls `onEnded` (or starts over if `shouldLoop`). While inactive, it shows the first
// frame (the four logos), the way a paused video shows its poster. With reduced motion it
// stays on the final state and hands over after a pause.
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

// Each logo starts in a 2×2 grid in the middle of the card (`start`) and moves into the
// row at the top (`x`). The grid unfolds without the tiles crossing: the top pair slides
// out to the ends of the row, and the bottom pair rises between them a moment later
// (`delay`, in ms).
const LOGOS = [
  { name: 'Claude', src: claudeLogo, x: 41, start: { x: 105, y: 129.5 }, delay: 0 },
  { name: 'Cursor', src: cursorLogo, x: 105, start: { x: 105, y: 193.5 }, delay: 80 },
  { name: 'Codex', src: codexLogo, x: 169, start: { x: 169, y: 193.5 }, delay: 80 },
  { name: 'Gemini', src: geminiLogo, x: 233, start: { x: 169, y: 129.5 }, delay: 0 },
];
const LOGO_SIZE = 50;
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

const TICK_MS = 50;
const CHAR_MS = 40;
const MOVE_MS = 600;
const END_HOLD_MS = 1800;

// When each step starts, in ms from the start.
const AT = { move: 500, drops: 1200, bus: 1350, trunk: 1600, tag: 1800, tail: 2000, console: 2200 };
AT.select = AT.console + 400;
AT.rows = AT.select + LINES[0].text.length * CHAR_MS + 300;
AT.drop = AT.rows + 500;
AT.error = AT.drop + LINES[2].text.length * CHAR_MS + 300;
const LINE_AT = { select: AT.select, rows: AT.rows, drop: AT.drop, error: AT.error };
const DURATION_MS = AT.error + END_HOLD_MS;

// The lines stop 4px short of the tiles, the tag and the console, as in the design.
// The connectors, drawn in the direction the requests travel: down from each logo, along
// the bus to the middle, down into the MCP tag, and from the tag to the console.
const CONNECTORS = [
  ...LOGOS.map(({ name, x }) => ({
    key: name,
    d: `M${x + LOGO_SIZE / 2} 116V134`,
    at: AT.drops,
  })),
  { key: 'bus-left', d: 'M66 134H162', at: AT.bus },
  { key: 'bus-right', d: 'M258 134H162', at: AT.bus },
  { key: 'trunk', d: 'M162 134V168', at: AT.trunk },
  { key: 'tail', d: 'M162 203V226', at: AT.tail },
];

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
  if (prefersReducedMotion) time = DURATION_MS;
  // At the very start of a run everything snaps back without a transition.
  const isResetting = time === 0;
  const transition = isResetting ? 'duration-0' : 'duration-300';

  return (
    <span
      className="@container absolute inset-0 font-mono leading-none"
      style={{ '--u': `calc(100cqw / ${DESIGN_WIDTH})` }}
    >
      <svg
        className="absolute inset-0 size-full"
        viewBox="0 0 324 373"
        fill="none"
        preserveAspectRatio="none"
      >
        <g transform={`translate(0 ${SHIFT_Y})`}>
          {CONNECTORS.map(({ key, d, at }) => (
            <path
              className={cn('transition-[stroke-dashoffset] ease-out', transition)}
              d={d}
              stroke="#797D86"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
              pathLength="1"
              strokeDasharray="1"
              strokeDashoffset={time >= at ? 0 : 1}
              key={key}
            />
          ))}
        </g>
      </svg>

      {LOGOS.map(({ name, src, x, start, delay }) => (
        <span
          className={cn(
            'absolute flex items-center justify-center border border-[#303236] bg-[#242628] transition-[left,top] ease-in-out',
            isResetting && 'duration-0'
          )}
          style={{
            left: u(time >= AT.move ? x : start.x),
            top: u(time >= AT.move ? LOGOS_END_Y : start.y),
            width: u(LOGO_SIZE),
            height: u(LOGO_SIZE),
            transitionDuration: isResetting ? undefined : `${MOVE_MS}ms`,
            transitionDelay: isResetting ? undefined : `${delay}ms`,
          }}
          key={name}
        >
          <Image className="size-2/3" src={src} width={34} height={34} alt="" />
        </span>
      ))}

      <span
        className={cn(
          'absolute flex items-center justify-center bg-[#E4F1EB] font-medium tracking-[-0.04em] text-black-pure transition-[opacity,scale]',
          transition,
          time >= AT.tag ? 'scale-100 opacity-100' : 'scale-90 opacity-0'
        )}
        style={{
          left: u(135),
          top: u(173 + SHIFT_Y),
          width: u(53),
          height: u(26),
          fontSize: u(14),
        }}
      >
        MCP
      </span>

      <span
        className={cn(
          'absolute border border-[#303236] bg-[#131415]/70 backdrop-blur-md transition-opacity',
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
        }}
      >
        {LINES.map(({ key, y, text, className, prompt, until }) => {
          const since = time - LINE_AT[key];
          // Commands type in, with a cursor that stays until the answer comes; the answers
          // under them show at once.
          let shown = 0;
          if (since >= 0) shown = prompt ? Math.floor(since / CHAR_MS) : text.length;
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
