'use client';

import {
  cancelFrame,
  cubicBezier,
  domAnimation,
  frame,
  LazyMotion,
  m,
  useMotionValue,
  useTransform,
} from 'framer-motion';
import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useMemo } from 'react';
import { useInView } from 'react-intersection-observer';

import usePrefersReducedMotion from 'hooks/use-prefers-reduced-motion';

// When everything happens and with which curve. Every clip has a start and a duration in ms and
// a cubic bezier; the scene below is a function of the time and this file, so it can be stopped
// at any moment.
import TIMELINE from './ai-agents-timeline.json';

// The scene is one SVG drawn at the design size, so it scales as a whole and never reflows.
// Its resting frame is the static illustration, public/images/pages/use-cases/ai-agents.svg,
// which takes its place with reduced motion. The page opens on an app that is being built.
// The story: an agent is building an app, and partway through it calls the Neon API. Both go
// on in parallel: the app keeps loading while the API creates a project and the services come
// on one by one. The app needs all of them, so it shows up only after the last one. Then it
// makes way for the next app, which gets a project of its own.
// The motion follows the other Neon illustrations: the heroes of Functions, Object Storage and
// AI Gateway, and the videos on the home page. Lines grow from something that is already there.
// Boxes come on in place and never slide, scale or bounce. Counters and checkboxes switch
// with no easing. Whatever is active is green, and at the end everything fades at once.
const SCENE = { width: 656, height: 544 };

const COLOR = {
  green: '#34D59A', // whatever is active; it turns gray as the next part takes over
  line: '#61646B',
  border: '#303236',
  icon: '#94979E',
  placeholder: '#242628',
};

// The apps take turns. The first one is the app from the design; the others differ in their
// address and in the layout of their placeholders.
const APPS = [
  {
    address: 'https://my-app',
    logo: { x: 132, y: 107.5, width: 25.055, height: 25.055 },
    blocks: [
      { x: 163.32, y: 111.258, width: 140.306, height: 6.264 },
      { x: 163.32, y: 122.531, width: 98.966, height: 6.264 },
      { x: 480.637, y: 107.5, width: 43.846, height: 7.516 },
      { x: 132, y: 146, width: 320, height: 8 },
    ],
  },
  {
    address: 'https://my-shop',
    logo: { x: 132, y: 107.5, width: 16, height: 16, rx: 8 },
    blocks: [
      { x: 156, y: 112, width: 72, height: 7 },
      { x: 438, y: 112, width: 36, height: 7 },
      { x: 488, y: 112, width: 36, height: 7 },
      { x: 132, y: 132, width: 124, height: 22 },
      { x: 266, y: 132, width: 124, height: 22 },
      { x: 400, y: 132, width: 124, height: 22 },
    ],
  },
  {
    address: 'https://my-dashboard',
    logo: { x: 132, y: 107.5, width: 80, height: 19 },
    blocks: [
      { x: 132, y: 134, width: 124, height: 6 },
      { x: 132, y: 148, width: 96, height: 6 },
      ...[18, 27, 22, 34, 29, 40, 35, 46].map((height, index) => ({
        x: 300 + index * 29,
        y: 154 - height,
        width: 21,
        height,
      })),
    ],
  },
];
const API_BOX = { x: 268, y: 209, width: 120, height: 42 };
// The label stays in the middle of the box: it moves by half a letter for every letter of the
// time that is typed after it. `x` is its place in the design, next to "~1s".
const API_LABEL = { x: 282.5, letterWidth: 7.54 };
const API_TIME = ' ~1s';
const TIMER_LENGTH = ' 0.0s'.length;

// One arrow runs from the app to its project, under the API box. It goes in two moves: the first
// one takes the tip from behind the window to under the box, where it waits for the API, and the
// second one takes it out to the project. Each move draws its own piece of the line, so the piece
// above the box can turn gray while the one below is still green. `start` is where a piece begins,
// and the tip goes from `from` to `to`.
const ARROW = { x: 328, head: 'm328 0 2.887-5h-5.774z', headLength: 4.5 };
const ARROW_MOVES = [
  { id: 'request', start: 180, from: 174, to: 216 },
  { id: 'arrow', start: 216, from: 249, to: 277.5 },
];

const PROJECT_FRAME = { x: 108.5, y: 284.5, width: 439, height: 211 };
// The icons are drawn in square pixels, like the ones on the home page. Every character is a
// pixel, and a dot is an empty one.
const PIXEL = 1.5;
const SERVICES = [
  {
    id: 'postgres',
    name: 'Postgres',
    box: { x: 132.5, y: 348.5, width: 391, height: 47 },
    label: { x: 178, y: 378, fontSize: 16 },
    icon: {
      x: 148.5,
      y: 362,
      pixels: [
        '...#####...',
        '.#########.',
        '###########',
        '.#########.',
        '...#####...',
        '##.......##',
        '###########',
        '.#########.',
        '...#####...',
        '##.......##',
        '###########',
        '.#########.',
        '...#####...',
      ],
    },
  },
  {
    id: 'auth',
    name: 'Auth',
    box: { x: 132.5, y: 404.5, width: 91, height: 75 },
    label: { x: 146, y: 462, fontSize: 14 },
    icon: {
      x: 146,
      y: 418,
      pixels: [
        '...#####...',
        '..#######..',
        '..##...##..',
        '..##...##..',
        '..##...##..',
        '###########',
        '###########',
        '####...####',
        '####...####',
        '#####.#####',
        '#####.#####',
        '###########',
        '###########',
      ],
    },
  },
  {
    id: 'files',
    name: 'Files',
    box: { x: 232.5, y: 404.5, width: 91, height: 75 },
    label: { x: 246, y: 462, fontSize: 14 },
    icon: {
      x: 246,
      y: 418,
      pixels: [
        '#######....',
        '#......#...',
        '#.......#..',
        '#........#.',
        '#.........#',
        '#..#####..#',
        '#.........#',
        '#.........#',
        '#..#####..#',
        '#.........#',
        '#.........#',
        '#.........#',
        '###########',
      ],
    },
  },
  {
    id: 'functions',
    name: 'Functions',
    box: { x: 332.5, y: 404.5, width: 91, height: 75 },
    label: { x: 346, y: 462, fontSize: 14 },
    icon: {
      x: 346,
      y: 418,
      pixels: [
        '.......#...',
        '......##...',
        '.....###...',
        '....####...',
        '...#####...',
        '..#########',
        '.#########.',
        '#########..',
        '...#####...',
        '...####....',
        '...###.....',
        '...##......',
        '...#.......',
      ],
    },
  },
  {
    id: 'models',
    name: 'Models',
    box: { x: 432.5, y: 404.5, width: 91, height: 75 },
    label: { x: 446, y: 462, fontSize: 14 },
    icon: {
      x: 446,
      y: 418,
      pixels: [
        '.....###.....',
        '...#.###.#...',
        '..##.###.##..',
        '.##.......##.',
        '.#.........#.',
        '##.........##',
        '##.........##',
        '.............',
        '###.......###',
        '###.......###',
        '###.......###',
        '...##...##...',
        '....#####....',
      ],
    },
  },
];

// While an app loads, its window shows a spinner that turns in steps, one bar at a time.
const SPINNER = { x: 270, y: 132, bars: 8, fade: 0.12 };

const clamp = (value) => Math.min(Math.max(value, 0), 1);

// How far a clip is at a given time, from 0 to 1, after its curve.
const createClip = ({ start, duration, ease }) => {
  const curve = cubicBezier(...ease);

  return (time) => {
    const progress = clamp((time - start) / Math.max(duration, 1));
    return progress === 0 || progress === 1 ? progress : curve(progress);
  };
};

// Turns the pixels of an icon into a path, one rectangle for every run of them.
const createIcon = ({ x, y, pixels }) =>
  pixels
    .flatMap((row, rowIndex) =>
      Array.from(row.matchAll(/#+/g), ({ 0: run, index }) => {
        const width = run.length * PIXEL;
        return `M${x + index * PIXEL} ${y + rowIndex * PIXEL}h${width}v${PIXEL}h${-width}z`;
      })
    )
    .join('');

// Goes from one color to another the way CSS transitions do.
const createMix = (from, to) => {
  const [first, last] = [from, to].map((color) =>
    [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16))
  );

  return (progress) => {
    if (progress <= 0) return from;
    if (progress >= 1) return to;
    const channels = first.map((value, index) =>
      Math.round(value + (last[index] - value) * progress)
    );
    return `rgb(${channels.join(', ')})`;
  };
};
const settleLine = createMix(COLOR.green, COLOR.line);
const settleBorder = createMix(COLOR.green, COLOR.border);
const settleIcon = createMix(COLOR.green, COLOR.icon);

const ICONS = SERVICES.map(({ icon }) => createIcon(icon));

// Turns the timeline into a function that returns everything that changes in the scene at a
// given time. The time runs through the cycles of all the apps, one after another.
const createScene = ({ duration, spinner, clips }) => {
  const clip = Object.fromEntries(
    Object.entries(clips).map(([name, values]) => [name, createClip(values)])
  );
  const hasStarted = (name, time) => time >= clips[name].start;
  const hasEnded = (name, time) => time >= clips[name].start + clips[name].duration;

  const getApiTime = (time) => {
    if (!hasStarted('time-in', time)) return '';
    if (hasStarted('time-out', time)) {
      const erased = Math.floor(clip['time-out'](time) * API_TIME.length);
      return API_TIME.slice(0, Math.max(API_TIME.length - erased, 0));
    }
    const tenths = Math.floor(clamp(clip.work(time)) * 10);
    const typed = Math.floor(clip['time-in'](time) * (TIMER_LENGTH - 1)) + 1;
    return (hasEnded('work', time) ? API_TIME : ` 0.${Math.min(tenths, 9)}s`).slice(0, typed);
  };

  return (totalTime) => {
    const cycle = Math.floor(totalTime / duration);
    const time = totalTime - cycle * duration;
    // A cycle starts with an app that is already loading. At the end everything fades out, and
    // the next app comes on in the empty window, so the loop has no seam.
    const leaving = clamp(1 - clip.clear(time));
    const next = clamp(clip.address(time));
    const loadingTime = time - clips.address.start + (hasStarted('address', time) ? 0 : duration);

    return {
      apps: APPS.map((_, index) => {
        const isCurrent = index === cycle % APPS.length;
        const isNext = index === (cycle + 1) % APPS.length;

        return {
          opacity: (isCurrent && leaving) || (isNext && next) || 0,
          content: isCurrent ? clamp(clip.app(time)) : 0,
        };
      }),
      loader: {
        opacity: hasStarted('app', time) ? next : 1,
        turn: Math.floor(loadingTime / spinner) % SPINNER.bars,
      },
      apiTime: getApiTime(time),
      arrow: ARROW_MOVES.map(({ id, from, to }) => ({
        opacity: hasStarted(id, time) ? leaving : 0,
        tip: from + (to - from) * clip[id](time),
        color: settleLine(clip[`${id}-settle`](time)),
      })),
      project: clamp(clip.project(time)) * leaving,
      services: SERVICES.map(({ id }) => ({
        opacity: clamp(clip[id](time)),
        border: settleBorder(clip[`${id}-settle`](time)),
        color: settleIcon(clip[`${id}-settle`](time)),
        icon: clamp(clip[`${id}-icon`](time)),
      })),
    };
  };
};

const App = ({ scene, index }) => {
  const { address, logo, blocks } = APPS[index];
  const opacity = useTransform(scene, ({ apps }) => apps[index].opacity);
  const content = useTransform(scene, ({ apps }) => apps[index].content);

  return (
    <m.g style={{ opacity }}>
      <text
        className="font-sans tracking-[-0.015em]"
        x={327.7}
        y={74}
        fill="#FAFAFA"
        fontSize={14}
        textAnchor="middle"
      >
        {address}
      </text>
      <m.g style={{ opacity: content }} fill={COLOR.placeholder}>
        <rect {...logo} fill="#FFFFFF" />
        {blocks.map((block) => (
          <rect {...block} key={`${block.x}-${block.y}`} />
        ))}
      </m.g>
    </m.g>
  );
};

App.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

const SpinnerBar = ({ scene, index }) => {
  // The brightest bar leads, and the ones behind it fade one by one
  const strokeOpacity = useTransform(scene, ({ loader }) => {
    const behind = (loader.turn + SPINNER.bars - index) % SPINNER.bars;
    return 1 - behind * SPINNER.fade;
  });

  return (
    <g transform={`rotate(${(index * 360) / SPINNER.bars} ${SPINNER.x} ${SPINNER.y})`}>
      <m.path d={`M${SPINNER.x} ${SPINNER.y - 7}v3.5`} style={{ strokeOpacity }} />
    </g>
  );
};

SpinnerBar.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

const Loader = ({ scene }) => {
  const opacity = useTransform(scene, ({ loader }) => loader.opacity);

  return (
    <m.g style={{ opacity }}>
      <g stroke="#E4F1EB" strokeWidth={1.5}>
        {Array.from({ length: SPINNER.bars }, (_, index) => (
          <SpinnerBar scene={scene} index={index} key={index} />
        ))}
      </g>
      <text className="font-mono tracking-[-0.02em]" x={285} y={136.5} fill="#94979E" fontSize={13}>
        Building app...
      </text>
    </m.g>
  );
};

Loader.propTypes = { scene: PropTypes.object.isRequired };

const AppWindow = ({ scene }) => (
  <>
    <path fill="#000" stroke="#494B50" d="M108.5 48.5h439v127h-439z" />
    <path fill="#18191B" stroke="#494B50" d="M108.5 48.5h439v40h-439z" />
    <path fill="#303236" d="M108 88h440v1H108z" />
    <circle cx="128" cy="68" r="4" fill="#FF5A48" />
    <circle cx="144" cy="68" r="4" fill="#303236" />
    <circle cx="160" cy="68" r="4" fill="#39A57D" />
    {APPS.map(({ address }, index) => (
      <App scene={scene} index={index} key={address} />
    ))}
    <Loader scene={scene} />
  </>
);

AppWindow.propTypes = { scene: PropTypes.object.isRequired };

const ArrowMove = ({ scene, index }) => {
  const { start } = ARROW_MOVES[index];
  const opacity = useTransform(scene, ({ arrow }) => arrow[index].opacity);
  const color = useTransform(scene, ({ arrow }) => arrow[index].color);
  const tip = useTransform(scene, ({ arrow }) => arrow[index].tip);
  const line = useTransform(
    tip,
    (value) => `M${ARROW.x} ${start}V${Math.max(value - ARROW.headLength, start)}`
  );

  return (
    <m.g style={{ opacity }}>
      <m.path d={line} style={{ stroke: color }} />
      <m.path d={ARROW.head} style={{ y: tip, fill: color }} />
    </m.g>
  );
};

ArrowMove.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

const NeonApi = ({ scene }) => {
  const time = useTransform(scene, ({ apiTime }) => apiTime);
  const x = useTransform(
    scene,
    ({ apiTime }) => API_LABEL.x + ((API_TIME.length - apiTime.length) * API_LABEL.letterWidth) / 2
  );

  return (
    <>
      <rect {...API_BOX} fill="#E4F1EB" />
      <m.text
        className="font-mono tracking-[-0.02em]"
        x={x}
        y={234.5}
        fill="#000"
        fontSize={13}
        fontWeight={500}
      >
        Neon API
        <m.tspan fillOpacity={0.5}>{time}</m.tspan>
      </m.text>
    </>
  );
};

NeonApi.propTypes = { scene: PropTypes.object.isRequired };

// A block of the project. It comes on in place, green until the next one starts.
const Service = ({ scene, index }) => {
  const { name, box, label } = SERVICES[index];
  const opacity = useTransform(scene, ({ services }) => services[index].opacity);
  const border = useTransform(scene, ({ services }) => services[index].border);
  const color = useTransform(scene, ({ services }) => services[index].color);
  const icon = useTransform(scene, ({ services }) => services[index].icon);

  return (
    <m.g style={{ opacity }}>
      <m.rect {...box} fill="#000" style={{ stroke: border }} />
      <m.path d={ICONS[index]} style={{ fill: color, opacity: icon }} shapeRendering="crispEdges" />
      <text className="font-sans tracking-[-0.02em]" fill="#FAFAFA" {...label}>
        {name}
      </text>
    </m.g>
  );
};

Service.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

const Project = ({ scene }) => {
  const opacity = useTransform(scene, ({ project }) => project);

  return (
    <m.g style={{ opacity }}>
      <rect
        {...PROJECT_FRAME}
        fill="#242628"
        fillOpacity={0.5}
        stroke="#61646B"
        strokeDasharray="3 3"
      />
      <path
        fill={COLOR.green}
        d="M151.673 308.006V328l-7.677-6.791v6.659H132V308zm-17.262 17.45h7.175v-9.539l7.676 6.792v-12.293l-14.85-.004z"
      />
      <text className="font-sans tracking-[-0.02em]" x={162} y={324} fill="#FAFAFA" fontSize={16}>
        Neon project
      </text>
      {SERVICES.map(({ id }, index) => (
        <Service scene={scene} index={index} key={id} />
      ))}
    </m.g>
  );
};

Project.propTypes = { scene: PropTypes.object.isRequired };

// The whole picture at the moment `time` holds. One app takes `timeline.duration`, and the next
// one follows.
export const AiAgentsScene = ({ time, timeline }) => {
  const getScene = useMemo(() => createScene(timeline), [timeline]);
  const scene = useTransform(time, getScene);

  return (
    <LazyMotion features={domAnimation}>
      <svg
        className="pointer-events-none block h-auto w-full"
        viewBox={`0 0 ${SCENE.width} ${SCENE.height}`}
        width={SCENE.width}
        height={SCENE.height}
        fill="none"
        aria-hidden
      >
        <defs>
          <pattern
            id="ai-agents-hero-stripes"
            width="6.554"
            height={SCENE.height}
            patternUnits="userSpaceOnUse"
          >
            <path fill="#A3A3A3" fillOpacity={0.02} d="M0 0h1.638v544H0z" />
          </pattern>
        </defs>
        <rect {...SCENE} fill="#131415" />
        <rect {...SCENE} fill="url(#ai-agents-hero-stripes)" />

        {ARROW_MOVES.map(({ id }, index) => (
          <ArrowMove scene={scene} index={index} key={id} />
        ))}
        <AppWindow scene={scene} />
        <Project scene={scene} />
        <NeonApi scene={scene} />
      </svg>
    </LazyMotion>
  );
};

AiAgentsScene.propTypes = {
  time: PropTypes.object.isRequired,
  timeline: PropTypes.shape({
    duration: PropTypes.number.isRequired,
    spinner: PropTypes.number.isRequired,
    clips: PropTypes.objectOf(
      PropTypes.shape({
        start: PropTypes.number.isRequired,
        duration: PropTypes.number.isRequired,
        ease: PropTypes.arrayOf(PropTypes.number).isRequired,
      })
    ).isRequired,
  }).isRequired,
};

const AiAgentsAnimation = ({ alt }) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [ref, isInView] = useInView({ threshold: 0.2 });
  const time = useMotionValue(0);

  // The browser gives no frames to a hidden tab, so the time stops there by itself.
  useEffect(() => {
    if (prefersReducedMotion !== false || !isInView) return undefined;

    const tick = ({ delta }) => time.set((time.get() + delta) % (TIMELINE.duration * APPS.length));
    frame.update(tick, true);

    return () => cancelFrame(tick);
  }, [prefersReducedMotion, isInView, time]);

  return (
    <div
      className="relative w-full select-none md:mx-auto md:max-w-[480px]"
      ref={ref}
      role="img"
      aria-label={alt}
    >
      <div className="motion-reduce:invisible">
        <AiAgentsScene time={time} timeline={TIMELINE} />
      </div>
      {/* CSS picks the static design, so it is right from the first paint */}
      <Image
        className="pointer-events-none absolute inset-0 hidden size-full motion-reduce:block"
        src="/images/pages/use-cases/ai-agents.svg"
        width={SCENE.width}
        height={SCENE.height}
        alt=""
        unoptimized
      />
    </div>
  );
};

AiAgentsAnimation.propTypes = { alt: PropTypes.string.isRequired };

export default AiAgentsAnimation;
