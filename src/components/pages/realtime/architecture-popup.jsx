'use client';

import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { cn } from 'utils/cn';

import {
  BRANCH_LINES,
  GRID_COLS,
  GRID_OFFSET,
  GRID_PITCH,
  KEY_FRAMES,
  POPUP_HEIGHT,
  POPUP_WIDTH,
  SCENES,
  INTRO_END,
  STATIC_SWEEP,
  TIMING,
  introFrame,
  revealTime,
} from './architecture-motion';

// White at 20 % and 66 % over the frame's #242628, as solid colors. Empty
// cells are not drawn, except as dots in "Cut polling cost".
// 'pop' (white), 'pop66' and 'pop20' (grays) grow slightly, springing in and
// settling back; their intro variants ('ipop…') grow less.
// 'a' is a continuous white level (the polling ripple) and 'w' a continuous
// mix from light gray to white (the branch flashes); both grow slightly as
// they brighten. They are drawn every frame through the cell's white overlay
// opacity and its scale only, so no colour is recomputed or repainted.
// d1–d4 are white at 66, 52, 38 and 26 %: the replica's slow drift. Moving
// into them cross-fades over 700 ms instead of 130 ms.
const CELL_CLASSES =
  'absolute size-3 [transition:background-color_130ms_linear,box-shadow_130ms_linear,scale_220ms_cubic-bezier(0.34,1.56,0.64,1)] data-[v=20]:bg-[#505153] data-[v=66]:bg-[#b5b5b6] data-[v=d1]:bg-[#b5b5b6] data-[v=d2]:bg-[#969798] data-[v=d3]:bg-[#78797a] data-[v=d4]:bg-[#5d5e60] data-[v=d1]:duration-700 data-[v=d2]:duration-700 data-[v=d3]:duration-700 data-[v=d4]:duration-700 data-[v=100]:bg-white data-[v=off]:bg-[#303236] data-[v=pop]:scale-115 data-[v=pop]:bg-white data-[v=pop66]:scale-115 data-[v=pop66]:bg-[#b5b5b6] data-[v=pop20]:scale-115 data-[v=pop20]:bg-[#505153] data-[v=ipop]:scale-106 data-[v=ipop]:bg-white data-[v=ipop66]:scale-106 data-[v=ipop66]:bg-[#b5b5b6] data-[v=ipop20]:scale-106 data-[v=ipop20]:bg-[#505153] data-[v=a]:transition-none data-[v=w]:bg-[#b5b5b6] data-[v=w]:transition-none data-[v=ring]:shadow-[inset_0_0_0_1px_#fff]';

const CELLS = KEY_FRAMES.primary.map((_, i) => ({
  left: GRID_OFFSET[0] + (i % GRID_COLS) * GRID_PITCH,
  top: GRID_OFFSET[1] + Math.floor(i / GRID_COLS) * GRID_PITCH,
}));

const DotGrid = ({ scene, isPlaying, reduceMotion, animate }) => {
  const cellRefs = useRef([]);
  const sweepRef = useRef(null);
  const lineRefs = useRef([]);

  useEffect(() => {
    if (!isPlaying) return undefined;

    const apply = ({ cells, sweep = null, lines = null }) => {
      cells.forEach((value, i) => {
        const cell = cellRefs.current[i];
        const next = String(value);
        if (!cell || cell.dataset.level === next) return;
        cell.dataset.level = next;
        // 'a<0–1>' (white) and 'w<0–1>' (gray to white) are continuous
        // levels, drawn directly every frame.
        const overlay = cell.firstChild;
        if (/^[aw]\d/.test(next)) {
          const level = Number(next.slice(1));
          [cell.dataset.v] = next;
          cell.style.scale = String(1 + level * 0.12);
          overlay.style.transition = 'none';
          overlay.style.opacity = String(level);
        } else {
          cell.dataset.v = next;
          cell.style.scale = '';
          overlay.style.transition = '';
          overlay.style.opacity = '';
        }
      });
      lineRefs.current.forEach((branchLine, i) => {
        if (branchLine) branchLine.style.opacity = lines ? String(lines[i]) : '1';
      });
      const line = sweepRef.current;
      if (line) {
        line.style.opacity = sweep === null ? '0' : '1';
        if (sweep !== null) line.style.transform = `translateX(${sweep}px)`;
      }
    };

    if (reduceMotion) {
      apply({ cells: KEY_FRAMES[scene], sweep: STATIC_SWEEP[scene] ?? null });
      return undefined;
    }

    let frame;
    // The grid's timeline starts with the rest of the popup.
    const start = performance.now() + TIMING.popupShift;
    const loopStart = INTRO_END[scene];
    const tick = (now) => {
      const t = now - start;
      if (t < loopStart) {
        apply(introFrame(scene, Math.max(0, t)));
      } else {
        apply(SCENES[scene](t - loopStart));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [isPlaying, reduceMotion, scene]);

  return (
    <div
      className={cn(
        'absolute top-2 left-2 h-[109px] w-[166px] overflow-hidden bg-[#242628]',
        animate && 'animate-realtime-arch-pop'
      )}
    >
      {scene === 'branches' &&
        BRANCH_LINES.map(([left, top, height], i) => (
          <span
            className="absolute w-px bg-[#797d86] transition-opacity duration-200"
            style={{ left, top, height }}
            ref={(node) => {
              lineRefs.current[i] = node;
            }}
            key={`${left}-${top}`}
          />
        ))}
      {/* Only "Cut polling cost" keeps the empty-cell dots: its quiet grid needs them. */}
      {scene === 'polling' &&
        CELLS.map(({ left, top }) => (
          <span
            className="absolute size-0.5 bg-[rgba(121,125,134,0.45)]"
            style={{ left: left + 5, top: top + 5 }}
            key={`dot-${left}-${top}`}
          />
        ))}
      {CELLS.map(({ left, top }, i) => (
        <span
          className={CELL_CLASSES}
          style={{ left, top }}
          data-v={KEY_FRAMES[scene][i]}
          ref={(node) => {
            cellRefs.current[i] = node;
          }}
          key={`cell-${left}-${top}`}
        >
          <span className="absolute inset-0 bg-white opacity-0 transition-opacity duration-[130ms] ease-linear" />
        </span>
      ))}
      {scene === 'branches' && (
        <span
          className="absolute top-0.5 left-0 h-[105px] w-px bg-[repeating-linear-gradient(to_bottom,#fff_0_3px,transparent_3px_5px)] opacity-0"
          style={{ transform: `translateX(${STATIC_SWEEP.branches}px)` }}
          ref={sweepRef}
        />
      )}
    </div>
  );
};

DotGrid.propTypes = {
  scene: PropTypes.oneOf(Object.keys(KEY_FRAMES)).isRequired,
  isPlaying: PropTypes.bool.isRequired,
  reduceMotion: PropTypes.bool.isRequired,
  animate: PropTypes.bool.isRequired,
};

// As on the homepage, the card itself only fades in: inside it the grid's
// background grows from 80 % while the frame brackets close in onto it from
// about 15 % further out, both over frames 10–40 on cubic-bezier(0, 0.38, 0, 1).
const CORNERS = [
  { className: 'top-2 left-2 border-t border-l', from: '-12px -8px' },
  { className: 'top-2 left-[168px] border-t border-r', from: '12px -8px' },
  { className: 'top-[111px] left-2 border-b border-l', from: '-12px 8px' },
  { className: 'top-[111px] left-[168px] border-r border-b', from: '12px 8px' },
];

// Text, as in the homepage Rive popups: the title types out character by
// character (frames 10–58, cubic-bezier(0.42, 0, 0.1734, 1))
// while it fades in, without moving; then the description lines appear one after
// another (from frame 43, 12 frames apart), each fading in and rising 2.5 px.
const TITLE_DELAY = 167 + TIMING.popupShift;
const TITLE_DURATION = 800;
const TITLE_EASE = [0.42, 0, 0.1734, 1];
const LINE_DELAY = 717 + TIMING.popupShift;
const LINE_STEP = 200;

const Title = ({ text, animate }) => {
  if (!animate) return text;
  const chars = Array.from(text);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {chars.map((char, i) => (
          <span
            className="animate-realtime-arch-char"
            style={{
              animationDelay: `${Math.round(TITLE_DELAY + revealTime(i / chars.length, TITLE_EASE) * TITLE_DURATION)}ms`,
            }}
            // Characters repeat within the title, so their position is the key.
            key={i}
          >
            {char}
          </span>
        ))}
      </span>
    </>
  );
};

Title.propTypes = {
  text: PropTypes.string.isRequired,
  animate: PropTypes.bool.isRequired,
};

const Description = ({ lines, animate }) =>
  lines.map((line, i) => (
    <p
      className={cn(animate && 'animate-realtime-arch-line-in')}
      style={animate ? { animationDelay: `${LINE_DELAY + i * LINE_STEP}ms` } : undefined}
      key={line}
    >
      {line}
    </p>
  ));

Description.propTypes = {
  lines: PropTypes.arrayOf(PropTypes.string).isRequired,
  animate: PropTypes.bool.isRequired,
};

const ArchitecturePopup = ({ id, item, isOpen, run, position, reduceMotion }) => {
  const animate = isOpen && !reduceMotion;

  return (
    <div
      className={cn(
        'pointer-events-none absolute top-0 left-0 z-30 transition-[opacity,visibility] ease-[cubic-bezier(0.23,1,0.32,1)]',
        isOpen ? 'visible opacity-100 duration-0' : 'invisible opacity-0 duration-150'
      )}
      style={{
        width: POPUP_WIDTH,
        height: POPUP_HEIGHT,
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
      }}
      id={id}
      role="group"
      aria-label={item.label}
      aria-hidden={!isOpen}
      data-architecture-popup={item.id}
    >
      <div className={cn('size-full', animate && 'animate-realtime-arch-fade')} key={run}>
        <div className="relative size-full bg-[#18191b] font-mono">
          <DotGrid
            scene={item.scene}
            isPlaying={isOpen}
            reduceMotion={reduceMotion}
            animate={animate}
          />
          {CORNERS.map(({ className, from }) => (
            <span
              className={cn(
                'absolute size-1.5 border-white',
                className,
                animate && 'animate-realtime-arch-corner'
              )}
              style={{ '--corner-from': from }}
              key={className}
            />
          ))}
          <p
            className={cn(
              'absolute top-[130px] left-2 text-[14px] leading-none font-medium tracking-[0.02em] whitespace-nowrap text-white uppercase',
              animate && 'animate-realtime-arch-title'
            )}
          >
            <Title text={item.title} animate={animate} />
          </p>
          <div
            className={cn(
              'absolute top-[152px] left-2 text-[12px] leading-[1.125] tracking-[0.04em] whitespace-nowrap text-[#c9cbcf]'
            )}
          >
            <Description lines={item.lines} animate={animate} />
          </div>
        </div>
      </div>
    </div>
  );
};

ArchitecturePopup.propTypes = {
  id: PropTypes.string.isRequired,
  item: PropTypes.shape({
    id: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    lines: PropTypes.arrayOf(PropTypes.string).isRequired,
    scene: PropTypes.string.isRequired,
  }).isRequired,
  isOpen: PropTypes.bool.isRequired,
  run: PropTypes.number.isRequired,
  position: PropTypes.shape({ x: PropTypes.number, y: PropTypes.number }).isRequired,
  reduceMotion: PropTypes.bool.isRequired,
};

export default ArchitecturePopup;
