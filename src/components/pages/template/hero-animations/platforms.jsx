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
  useTransform,
} from 'framer-motion';
import PropTypes from 'prop-types';
import { useEffect, useMemo, useState } from 'react';
import { useInView } from 'react-intersection-observer';

import usePrefersReducedMotion from 'hooks/use-prefers-reduced-motion';

// When everything happens and with which curve. Every clip has a start and a duration in ms and
// a cubic bezier; the scene below is a function of the time and this file, so it can be stopped
// at any moment.
import TIMELINE from './platforms-timeline.json';

// The one idea: someone appears on your platform, and right away they have a database of their own.
// A row on the left and its project on the right come in as a pair, and a line is drawn
// between them. It is green on its turn and gray once they are connected.

// The scene is one SVG at the size of the static design, public/images/pages/use-cases/platforms.svg,
// so it scales as a whole. The loop starts with the empty slots and ends with that finished design,
// which then fades out. Only the green of the last pair is gone by then: it belongs to its turn.
const STAGE = {
  width: 576,
  height: 225,
  sourceX: 12,
  projectX: 404,
  rowWidth: 160,
  rowHeight: 48,
  api: { x: 232, y: 109, width: 112, height: 48 },
};

// `y` is the top of both rows of a pair. The wires run through the middle of the rows, and
// all meet at the Neon API. The clips of a pair end with its number, starting from 1.
const PAIRS = [
  {
    source: 'User',
    project: 'Postgres',
    y: 53,
    wireIn: [
      [186, 77],
      [204, 77],
      [204, 133],
      [229, 133],
    ],
    wireOut: [
      [347, 133],
      [372, 133],
      [372, 77],
      [388.307, 77],
    ],
  },
  {
    source: 'Workspace',
    project: 'Postgres',
    y: 109,
    wireIn: [
      [186, 133],
      [229, 133],
    ],
    wireOut: [
      [347, 133],
      [388.307, 133],
    ],
  },
  {
    source: 'Generated app',
    project: 'Full backend',
    y: 165,
    wireIn: [
      [186, 189],
      [204, 189],
      [204, 133],
      [229, 133],
    ],
    wireOut: [
      [347, 133],
      [372, 133],
      [372, 189],
      [388.307, 189],
    ],
  },
];

const GREEN = '#34D59A';
const BORDER = '#303236';
const SLOT = '#494B50';
// A wire and its arrow once the row and its project are connected
const WIRE_LINKED = '#61646B';

const LABEL = 'fill-[#FAFAFA] font-sans text-[15px] tracking-[-0.02em]';

const clamp = (value) => Math.min(Math.max(value, 0), 1);
const blend = (from, to, progress) => {
  if (progress <= 0) return from;
  if (progress >= 1) return to;
  return mix(from, to)(progress);
};

// The database in the pixel style of the home page, one shape for each disk.
const DATABASE_ICON = [
  'M19 16h6v1h3v1h1v2h-1v1h-3v1h-6v-1h-3v-1h-1v-2h1v-1h3z',
  'M15 22h3v1h8v-1h3v3h-1v1h-3v1h-6v-1h-3v-1h-1z',
  'M15 27h3v1h8v-1h3v3h-1v1h-3v1h-6v-1h-3v-1h-1z',
].join('');

// The server renders the finished design, which stays with reduced motion or without JavaScript.
// Everyone else gets the empty slots from the first paint, so nothing flashes before the loop
// starts.
const WAITING = {
  hidden: 'group-data-waiting:motion-safe:[@media(scripting:enabled)]:invisible',
  slot: 'group-data-waiting:motion-safe:[@media(scripting:enabled)]:opacity-100!',
};

// How far a clip is at a given time, from 0 to 1, after its curve.
const createClip = ({ start, duration, ease }) => {
  const curve = cubicBezier(...ease);

  return (time) => {
    const progress = clamp((time - start) / Math.max(duration, 1));
    return progress === 0 || progress === 1 ? progress : curve(progress);
  };
};

// Turns the timeline into a function that returns everything that changes in the scene at a
// given time.
const createScene = ({ clips }) => {
  const clip = Object.fromEntries(
    Object.entries(clips).map(([name, values]) => [name, createClip(values)])
  );

  // A label is typed letter by letter. Every letter gets the same share of the clip, and the first
  // one is there as soon as it starts.
  const getLabel = (label, name, time) => {
    if (time < clips[name].start) return '';
    return label.slice(0, 1 + Math.floor(label.length * clamp(clip[name](time))));
  };

  // A node has no entrance of its own: its clip is so short that the empty slot switches to the
  // finished box in one frame.
  const getNode = (label, name, labelName, time, reset) => {
    const box = clamp(clip[name](time));
    return { box, slot: box === 1 ? reset : 1, label: getLabel(label, labelName, time) };
  };

  return (time) => {
    // At the end everything leaves together, and the empty slots come back for the next round.
    const reset = clamp(clip.reset(time));

    return PAIRS.map(({ source, project }, index) => {
      const number = index + 1;
      // A pair is green on its turn only.
      const settled = clip[`settle-${number}`](time);

      return {
        opacity: 1 - reset,
        wireColor: blend(GREEN, WIRE_LINKED, settled),
        borderColor: blend(GREEN, BORDER, settled),
        line: clip[`line-${number}`](time),
        source: getNode(source, `source-${number}`, `source-label-${number}`, time, reset),
        project: getNode(project, `project-${number}`, `project-label-${number}`, time, reset),
        icon: clip[`icon-${number}`](time),
      };
    });
  };
};

const getPath = (points) => `M${points.map((point) => point.join(' ')).join('L')}`;

// The wires only run horizontally and vertically.
const getDistance = ([x1, y1], [x2, y2]) => Math.abs(x2 - x1) + Math.abs(y2 - y1);
const getLength = (points) =>
  points.slice(1).reduce((sum, point, index) => sum + getDistance(points[index], point), 0);

// The point of a wire at this distance from its start, and which way the wire goes there.
const getPoint = ([from, to, ...rest], distance) => {
  const length = getDistance(from, to);
  if (distance > length && rest.length > 0) return getPoint([to, ...rest], distance - length);

  const direction = from.map((value, axis) => (to[axis] - value) / length);
  return { point: from.map((value, axis) => value + direction[axis] * distance), direction };
};

const ARROW = { length: 5, halfWidth: 2.887 };

// The arrow leads the line: its tip is always the end of the drawn part, and it turns together
// with the wire. It grows out of the start of a wire and shrinks into the API.
const getArrow = (line, wireIn, wireOut) => {
  const isIn = line < 0.5;
  const wire = isIn ? wireIn : wireOut;
  const length = getLength(wire);
  const distance = length * clamp(isIn ? line * 2 : line * 2 - 1);
  const left = isIn ? length - distance : ARROW.length;
  const size = Math.min(distance, left, ARROW.length) / ARROW.length;

  const {
    point: [x, y],
    direction: [dx, dy],
  } = getPoint(wire, distance);
  const [baseX, baseY] = [x - dx * ARROW.length * size, y - dy * ARROW.length * size];
  const halfWidth = ARROW.halfWidth * size;
  const corners = [
    [x, y],
    [baseX + dy * halfWidth, baseY - dx * halfWidth],
    [baseX - dy * halfWidth, baseY + dx * halfWidth],
  ];

  return `${getPath(corners.map((corner) => corner.map((value) => Number(value.toFixed(3)))))}Z`;
};

// The length of a path counts as 1, and one dash covers all of it. Shifting the dash draws it.
const getDashOffset = (progress) => 1.01 * (1 - clamp(progress));

const Wires = ({ scene, index }) => {
  const { wireIn, wireOut } = PAIRS[index];
  const color = useTransform(scene, (pairs) => pairs[index].wireColor);
  // One movement from the row to its project. The API is in the middle of the wire, so each side
  // of it gets half of the way, and the line leaves the API at the moment it gets there.
  const inOffset = useTransform(scene, (pairs) => getDashOffset(pairs[index].line * 2));
  const outOffset = useTransform(scene, (pairs) => getDashOffset(pairs[index].line * 2 - 1));
  const arrow = useTransform(scene, (pairs) => getArrow(pairs[index].line, wireIn, wireOut));

  return (
    <m.g style={{ color }}>
      {[
        { d: getPath(wireIn), strokeDashoffset: inOffset },
        { d: getPath(wireOut), strokeDashoffset: outOffset },
      ].map(({ d, strokeDashoffset }) => (
        <m.path
          d={d}
          stroke="currentColor"
          pathLength="1"
          strokeDasharray="1 2"
          style={{ strokeDashoffset }}
          key={d}
        />
      ))}
      <m.path d={arrow} fill="currentColor" />
    </m.g>
  );
};

Wires.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

// A row on the platform or a project: the same node with the same entrance, so the second one
// reads as the answer to the first.
const PairNode = ({ scene, index, side, x, fill, hasIcon = false }) => {
  const box = { x: 0.5, y: 0.5, width: STAGE.rowWidth - 1, height: STAGE.rowHeight - 1 };
  const slotOpacity = useTransform(scene, (pairs) => pairs[index][side].slot);
  const opacity = useTransform(scene, (pairs) => pairs[index].opacity * pairs[index][side].box);
  const borderColor = useTransform(scene, (pairs) => pairs[index].borderColor);
  const label = useTransform(scene, (pairs) => pairs[index][side].label);
  const iconOpacity = useTransform(scene, (pairs) => pairs[index].icon);

  return (
    <g transform={`translate(${x} ${PAIRS[index].y})`}>
      {/* The empty slot, waiting for someone */}
      <m.rect
        className={WAITING.slot}
        {...box}
        stroke={SLOT}
        strokeDasharray="3 3"
        style={{ opacity: slotOpacity }}
      />
      <m.g className={WAITING.hidden} style={{ opacity }}>
        <m.rect {...box} fill={fill} style={{ stroke: borderColor }} />
        {hasIcon && <m.path fill="#fff" d={DATABASE_ICON} style={{ opacity: iconOpacity }} />}
        <text className={LABEL} x={hasIcon ? 38 : 14} y="30">
          <m.tspan>{label}</m.tspan>
        </text>
      </m.g>
    </g>
  );
};

PairNode.propTypes = {
  scene: PropTypes.object.isRequired,
  index: PropTypes.number.isRequired,
  side: PropTypes.oneOf(['source', 'project']).isRequired,
  x: PropTypes.number.isRequired,
  fill: PropTypes.string.isRequired,
  hasIcon: PropTypes.bool,
};

const PlatformWindow = () => (
  <>
    <path fill="#000" stroke="#494B50" d="M.5.5h183v224H.5z" />
    <path fill="#18191B" stroke="#494B50" d="M.5.5h183v40H.5z" />
    <path fill={BORDER} d="M0 40h184v1H0z" />
    <circle cx="18" cy="20" r="4" fill="#FF5A48" />
    <circle cx="32" cy="20" r="4" fill={BORDER} />
    <circle cx="46" cy="20" r="4" fill="#39A57D" />
    <text
      className="fill-[#FAFAFA] font-sans text-[13px] tracking-[-0.02em]"
      x="172.5"
      y="25"
      textAnchor="end"
    >
      your-platform
    </text>
  </>
);

const NeonProjects = () => (
  <>
    <path
      fill="#242628"
      fillOpacity="0.5"
      stroke="#61646B"
      strokeDasharray="3 3"
      d="M392.5.5h183v224h-183z"
    />
    <path
      fill={GREEN}
      d="M423.706 15.005V33l-6.909-6.112v5.993H406V15zm-15.536 15.706h6.457v-8.586l6.909 6.113V17.174l-13.365-.003z"
    />
    <text className={LABEL} x="432" y="29">
      Neon projects
    </text>
  </>
);

// The lines go behind it, so it does not move.
const NeonApi = () => (
  <>
    <rect {...STAGE.api} fill="#E4F1EB" />
    <text
      className="fill-black-pure font-mono text-[13px] font-medium tracking-[-0.02em]"
      x={STAGE.api.x + 25.5}
      y={STAGE.api.y + 29}
    >
      Neon API
    </text>
  </>
);

// The whole picture at the moment `time` holds.
export const PlatformsScene = ({ time, timeline }) => {
  const getScene = useMemo(() => createScene(timeline), [timeline]);
  const scene = useTransform(time, getScene);
  const wiresOpacity = useTransform(scene, ([pair]) => pair.opacity);

  return (
    <LazyMotion features={domAnimation}>
      <svg
        className="block h-auto w-full"
        width={STAGE.width}
        height={STAGE.height}
        viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
        fill="none"
        aria-hidden
      >
        {/* The wires overlap near the API, so they fade as one picture */}
        <m.g className={WAITING.hidden} style={{ opacity: wiresOpacity }}>
          {PAIRS.map(({ source }, index) => (
            <Wires scene={scene} index={index} key={source} />
          ))}
        </m.g>

        <PlatformWindow />
        {PAIRS.map(({ source }, index) => (
          <PairNode
            scene={scene}
            index={index}
            side="source"
            x={STAGE.sourceX}
            fill="#131415"
            key={source}
          />
        ))}

        <NeonApi />

        <NeonProjects />
        {PAIRS.map(({ source }, index) => (
          <PairNode
            scene={scene}
            index={index}
            side="project"
            x={STAGE.projectX}
            fill="#000"
            hasIcon
            key={source}
          />
        ))}
      </svg>
    </LazyMotion>
  );
};

PlatformsScene.propTypes = {
  time: PropTypes.object.isRequired,
  timeline: PropTypes.shape({
    duration: PropTypes.number.isRequired,
    clips: PropTypes.objectOf(
      PropTypes.shape({
        start: PropTypes.number.isRequired,
        duration: PropTypes.number.isRequired,
        ease: PropTypes.arrayOf(PropTypes.number).isRequired,
      })
    ).isRequired,
  }).isRequired,
};

const PlatformsAnimation = ({ alt }) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [ref, isInView] = useInView({ threshold: 0.2 });
  // The finished design, right before it fades out.
  const time = useMotionValue(TIMELINE.clips.reset.start);
  const [isWaiting, setIsWaiting] = useState(true);
  const isPlaying = prefersReducedMotion === false && isInView;

  // Go to the start of the loop, and show the scene once its first frame is drawn.
  useEffect(() => {
    if (prefersReducedMotion !== false) {
      time.set(TIMELINE.clips.reset.start);
      return undefined;
    }

    const showScene = () => setIsWaiting(false);
    time.set(0);
    frame.postRender(showScene);

    return () => cancelFrame(showScene);
  }, [prefersReducedMotion, time]);

  // The browser gives no frames to a hidden tab, so the time stops there by itself.
  useEffect(() => {
    if (!isPlaying) return undefined;

    const tick = ({ delta }) => time.set((time.get() + delta) % TIMELINE.duration);
    frame.update(tick, true);

    return () => cancelFrame(tick);
  }, [isPlaying, time]);

  return (
    <div
      className="group pointer-events-none w-full select-none"
      data-waiting={isWaiting || undefined}
      ref={ref}
      role="img"
      aria-label={alt}
    >
      <PlatformsScene time={time} timeline={TIMELINE} />
    </div>
  );
};

PlatformsAnimation.propTypes = {
  alt: PropTypes.string.isRequired,
};

export default PlatformsAnimation;
