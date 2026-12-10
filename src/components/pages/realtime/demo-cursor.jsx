'use client';

import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import { cn } from 'utils/cn';

// The collaborator cursor shared by the Realtime demos (Figma component
// "Cursor"): a pointer with a name label. Moves are CSS transitions on
// `translate`; the idle drift runs through the Web Animations API, so both stay
// on the compositor, off the main thread.

export const MOVE_EASE = 'cubic-bezier(0.65, 0, 0.35, 1)';
// The drift settles on the same gentle ease-in-out as the moves: a strong
// ease-out would start it with a visible jump.
const SETTLE_MS = 400;

// Turns the drift's waypoints into a smooth closed loop (Catmull-Rom), sampled
// densely and played linearly, so the cursor glides through each waypoint
// instead of stopping at it.
const smoothLoop = (values, samples = 10) => {
  const points = values.slice(0, -1);
  const n = points.length;
  const at = (i) => points[(i + n) % n];
  const path = [];
  for (let i = 0; i < n; i += 1) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < samples; k += 1) {
      const t = k / samples;
      path.push(
        0.5 *
          (2 * p1 +
            (p2 - p0) * t +
            (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2 +
            (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
      );
    }
  }
  path.push(points[0]);
  return path;
};

const DemoCursor = ({
  name,
  color,
  x,
  y,
  move,
  ease = MOVE_EASE,
  wander,
  drifting,
  clicking,
  reducedMotion,
  className,
}) => {
  const [duration, delay] = move;
  const driftRef = useRef(null);
  const drift = drifting && !reducedMotion;

  // While waiting, the cursor drifts slightly; before an aim it settles from
  // wherever it is.
  useEffect(() => {
    const node = driftRef.current;
    if (!drift || !wander || !node?.animate) return undefined;
    const xs = smoothLoop(wander.x);
    const ys = smoothLoop(wander.y);
    const loop = node.animate(
      xs.map((value, i) => ({ translate: `${value}px ${ys[i]}px` })),
      { duration: wander.duration * 1000, iterations: Infinity, easing: 'linear' }
    );
    return () => {
      const current = getComputedStyle(node).translate;
      loop.cancel();
      if (current && current !== 'none') {
        node.animate([{ translate: current }, { translate: '0px 0px' }], {
          duration: SETTLE_MS,
          easing: ease,
        });
      }
    };
  }, [drift, wander, ease]);

  return (
    <div
      // This box covers its screen, so percentages are screen-relative.
      className={cn('pointer-events-none absolute inset-0 z-20 will-change-[translate]', className)}
      style={{
        translate: `${x} ${y}`,
        transition: reducedMotion ? 'none' : `translate ${duration}s ${ease} ${delay}s`,
      }}
      data-demo-cursor={name}
    >
      <div className="w-fit will-change-[translate]" ref={driftRef}>
        {/* The click presses in fast and lets go softly. */}
        <div
          className={cn(
            'relative origin-top-left',
            clicking && !reducedMotion && 'animate-realtime-cursor-click'
          )}
        >
          <svg className="block size-3.5" viewBox="0 0 14 14" fill="none" aria-hidden>
            <path
              d="M1 1 12.5 5.6 7.4 7.4 5.6 12.5 1 1Z"
              fill={color}
              stroke="#0c0d0d"
              strokeLinejoin="round"
            />
          </svg>
          <span
            className="absolute top-4 left-[17px] px-1.5 py-[3px] font-mono text-[11px] leading-[13px] font-medium whitespace-nowrap text-[#0c0d0d]"
            style={{ backgroundColor: color }}
          >
            {name}
          </span>
        </div>
      </div>
    </div>
  );
};

DemoCursor.propTypes = {
  name: PropTypes.string.isRequired,
  color: PropTypes.string.isRequired,
  x: PropTypes.string.isRequired,
  y: PropTypes.string.isRequired,
  // [duration, delay] of the move to this spot, in seconds.
  move: PropTypes.arrayOf(PropTypes.number).isRequired,
  // Timing curve of the moves; the drift settles on the same one.
  ease: PropTypes.string,
  // Waypoints of the idle drift; needed only for a cursor that drifts.
  wander: PropTypes.shape({
    x: PropTypes.arrayOf(PropTypes.number).isRequired,
    y: PropTypes.arrayOf(PropTypes.number).isRequired,
    duration: PropTypes.number.isRequired,
  }),
  drifting: PropTypes.bool.isRequired,
  clicking: PropTypes.bool.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
  className: PropTypes.string,
};

export default DemoCursor;
