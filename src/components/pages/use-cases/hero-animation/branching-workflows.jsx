'use client';

import { cubicBezier, motion, useMotionValueEvent, useTransform } from 'framer-motion';
import PropTypes from 'prop-types';
import { createContext, useContext, useLayoutEffect, useMemo, useRef } from 'react';

// When everything happens and with which curve. A clip has a start and a duration in ms and a cubic
// bezier. The scene is a function of the time and this file. The curves and durations come from the
// "Operate it with agents" section of the homepage: its branching animation and its chat.
import TIMELINE from './branching-workflows-timeline.json';
import { Canvas, Label, Stripes } from './shared';
import { clamp, mix } from './timeline';
import { Timeline, useLoopOpacity, useTime } from './timeline-context';

const SceneContext = createContext(null);
const useScene = () => useContext(SceneContext);

const createClip = ({ start, duration, ease }) => {
  const curve = cubicBezier(...ease);

  return {
    start,
    duration,
    end: start + duration,
    curve,
    getProgress: (time) => {
      const progress = clamp((time - start) / duration);
      return progress === 0 || progress === 1 ? progress : curve(progress);
    },
  };
};

/** A motion value derived from the time in ms. */
const useTimed = (getValue) => useTransform(useScene().time, getValue);

/** Keeps the text of a label in step with the time, and with every change of the timeline. */
const useTextAt = (getText) => {
  const ref = useRef(null);
  const { time } = useScene();
  const draw = (value) => {
    const text = getText(value);
    if (ref.current && ref.current.textContent !== text) ref.current.textContent = text;
  };

  useMotionValueEvent(time, 'change', draw);
  useLayoutEffect(() => draw(time.get()));

  return ref;
};

/** Fades in with one clip and, optionally, out with another one. */
const Fade = ({ show, hide, children }) => {
  const { clips } = useScene();
  const opacity = useTimed(
    (time) =>
      (show ? clips[show].getProgress(time) : 1) * (hide ? 1 - clips[hide].getProgress(time) : 1)
  );

  return <motion.g style={{ opacity }}>{children}</motion.g>;
};

Fade.propTypes = {
  show: PropTypes.string,
  hide: PropTypes.string,
  children: PropTypes.node.isRequired,
};

/** One of the items that switch on one after another during a clip. */
const Item = ({ clip, index, count, fade, children }) => {
  const { getProgress } = useScene().clips[clip];
  // `fade` is the part of its turn that an item needs to switch on.
  const opacity = useTimed((time) => clamp((getProgress(time) * count - index) / fade));

  return <motion.g style={{ opacity }}>{children}</motion.g>;
};

Item.propTypes = {
  clip: PropTypes.string.isRequired,
  index: PropTypes.number.isRequired,
  count: PropTypes.number.isRequired,
  fade: PropTypes.number.isRequired,
  children: PropTypes.node.isRequired,
};

const BLACK = '#000';
const GREEN = '#39a57d';
const MINT = '#34d59a';
const ORANGE = '#f99d51';
const GRAY_98 = '#fafafa';
const GRAY_60 = '#94979e';
const GRAY_50 = '#797d86';
const GRAY_40 = '#61646b';
const GRAY_30 = '#494b50';
const GRAY_20 = '#303236';
const GRAY_15 = '#242628';
const GRAY_10 = '#18191b';
const PANEL = '#131415';

// The branch lines end at the edges of their windows.
const PREVIEW_BRANCH =
  'M176.5 272.5C193.285 272.5 208.251 261.93 213.863 246.112L239.053 175.124C243.776 161.814 255.061 152.188 268.5 149.358';
const CI_BRANCH =
  'M208.5 272.5C225.285 272.5 240.251 283.07 245.863 298.888L271.053 369.876C274.802 380.441 282.686 388.686 292.5 393.052';
const MERGE =
  'M529 148.5H553.874C571.234 148.5 586.612 159.698 591.942 176.22L615.176 248.245C619.839 262.702 633.295 272.5 648.486 272.5H656';

const SERVICES = [
  { name: 'DB', x: 0, width: 22 },
  { name: 'Auth', x: 26, width: 35 },
  { name: 'Files', x: 65, width: 41 },
  { name: 'Functions', x: 110, width: 68 },
  { name: 'AI', x: 182, width: 22 },
  { name: 'Realtime', x: 208, width: 61 },
];

const TESTS = [
  { name: 'Run migrations', time: '4s' },
  { name: 'Sign-up flow', time: '9s' },
  { name: 'File uploads', time: '6s' },
];

const Line = ({ clip, ...props }) => {
  const pathLength = useTimed(useScene().clips[clip].getProgress);
  // A path of zero length still draws a dot.
  const opacity = useTransform(pathLength, (value) => (value > 0 ? 1 : 0));

  return <motion.path style={{ pathLength, opacity }} {...props} />;
};

Line.propTypes = {
  clip: PropTypes.string.isRequired,
};

/** Changes from one color to another when the branch is deleted. */
const useMutedColor = (color, mutedColor) =>
  useTransform(useTimed(useScene().clips.delete.getProgress), [0, 1], [color, mutedColor]);

/** Fades in with a small shift from the side of its branch line. */
const Window = ({ clip, x, y, title, isDeleted = false, children }) => {
  const { clips, settings } = useScene();
  const { getProgress } = clips[clip];
  const titleColor = useMutedColor(GRAY_98, isDeleted ? GRAY_60 : GRAY_98);
  const redColor = useMutedColor('#ff5a48', isDeleted ? GRAY_20 : '#ff5a48');
  const greenColor = useMutedColor(GREEN, isDeleted ? GRAY_20 : GREEN);
  const opacity = useTimed(getProgress);
  const shiftX = useTimed((time) => settings.windowShiftX * (getProgress(time) - 1));
  const shiftY = useTimed((time) => settings.windowShiftY * (1 - getProgress(time)));
  const border = { x: x + 0.5, y: y + 0.5, width: 299, height: 183 };

  return (
    <motion.g style={{ opacity, x: shiftX, y: shiftY }}>
      <rect fill={BLACK} {...border} />
      <rect x={x} y={y} width={300} height={41} fill={GRAY_10} />
      <rect x={x} y={y + 40} width={300} height={1} fill={GRAY_20} />
      <motion.circle cx={x + 20} cy={y + 20} r={4} fill={redColor} />
      <circle cx={x + 36} cy={y + 20} r={4} fill={GRAY_20} />
      <motion.circle cx={x + 52} cy={y + 20} r={4} fill={greenColor} />
      <Label x={x + 150} y={y + 26} fill={titleColor} textAnchor="middle">
        {title}
      </Label>
      {children}
      {isDeleted ? (
        <>
          <Fade hide="delete">
            <rect stroke={GRAY_30} {...border} />
          </Fade>
          <Fade show="delete">
            <rect stroke={BLACK} {...border} />
            <rect stroke={GRAY_40} strokeDasharray="5 5" {...border} />
          </Fade>
        </>
      ) : (
        <rect stroke={GRAY_30} {...border} />
      )}
    </motion.g>
  );
};

Window.propTypes = {
  clip: PropTypes.string.isRequired,
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  title: PropTypes.string.isRequired,
  isDeleted: PropTypes.bool,
  children: PropTypes.node.isRequired,
};

/** They are a part of the window and come in together with it. */
const Services = ({ x, y, isDeleted = false }) => {
  const fill = useMutedColor(GRAY_15, isDeleted ? GRAY_10 : GRAY_15);
  const color = useMutedColor(GRAY_60, isDeleted ? GRAY_40 : GRAY_60);

  return SERVICES.map((service) => (
    <g key={service.name}>
      <motion.rect x={x + service.x} y={y} width={service.width} height={19} fill={fill} />
      <Label x={x + service.x + 4} y={y + 13} size={11} fill={color} mono>
        {service.name}
      </Label>
    </g>
  ));
};

Services.propTypes = {
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  isDeleted: PropTypes.bool,
};

// The "success" icon of the homepage. The spinner turns in steps until the check starts, gets a little
// bigger right before that, and closes under the green box.
const SPINNER_TICK = 67;
const SPINNER_PULSE = 150;
const SPINNER_SHRINK = 134;
const SPINNER_PULSE_EASE = cubicBezier(0.33, 0, 0.08, 1);
const SPINNER_SHRINK_EASE = cubicBezier(0.23, 0, 0, 1);
const BOX_EASE = cubicBezier(0.17, 0.17, 0, 1);
// Brightness of the rays, clockwise from the leading one.
const SPINNER_RAYS = [1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.25];
// The short side of the check lights up block by block, then the long side is drawn. `at` is the
// progress of the clip.
const CHECK_BLOCKS = [
  { x: 2, y: 6, at: 0.23 },
  { x: 4, y: 8, at: 0.365 },
  { x: 6, y: 10, at: 0.5 },
];
const CHECK_STROKE = { from: 0.5, to: 0.95 };

const getSpinnerScale = (time, spinner, check) => {
  if (time >= check.start) {
    return mix(1.15, 0.5, SPINNER_SHRINK_EASE(clamp((time - check.start) / SPINNER_SHRINK)));
  }
  const pulse = clamp((time - check.start + SPINNER_PULSE) / SPINNER_PULSE);
  return spinner.getProgress(time) * mix(1, 1.15, SPINNER_PULSE_EASE(pulse));
};

const CheckBlock = ({ x, y, at, progress, fill }) => {
  const opacity = useTransform(progress, (value) => (value >= at ? 1 : 0));

  return <motion.rect x={x} y={y} width={2} height={2} fill={fill} style={{ opacity }} />;
};

CheckBlock.propTypes = {
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  at: PropTypes.number.isRequired,
  progress: PropTypes.object.isRequired,
  fill: PropTypes.object.isRequired,
};

/** A spinner that turns into a check in a 16px box. */
const TestIcon = ({ x, y, spinner, check }) => {
  const fill = useMutedColor(MINT, GRAY_20);
  const tick = useMutedColor(BLACK, GRAY_60);
  const spinnerOpacity = useTimed((time) =>
    time >= spinner.start && time < check.start + SPINNER_TICK ? 1 : 0
  );
  const spinnerScale = useTimed((time) => getSpinnerScale(time, spinner, check));
  const spinnerRotate = useTimed(
    (time) => Math.floor(Math.max(0, time - spinner.start) / SPINNER_TICK) * 45
  );
  const progress = useTimed(check.getProgress);
  // The green box starts a little larger and closes in on its final size.
  const boxScale = useTransform(progress, (value) => mix(18 / 14, 1, BOX_EASE(value)));
  const strokeLength = useTransform(progress, (value) =>
    clamp((value - CHECK_STROKE.from) / (CHECK_STROKE.to - CHECK_STROKE.from))
  );
  const strokeOpacity = useTransform(strokeLength, (value) => (value > 0 ? 1 : 0));

  return (
    <g transform={`translate(${x} ${y})`}>
      <g transform="translate(8 8)">
        <motion.g
          style={{ opacity: spinnerOpacity, scale: spinnerScale, rotate: spinnerRotate }}
          stroke="#fff"
        >
          {SPINNER_RAYS.map((opacity, index) => (
            <path
              d="M0 -2.75V-6.75"
              transform={`rotate(${index * 45})`}
              strokeOpacity={opacity}
              key={opacity}
            />
          ))}
        </motion.g>
      </g>
      <motion.rect
        width={16}
        height={16}
        fill={fill}
        style={{ opacity: progress, scale: boxScale }}
      />
      {CHECK_BLOCKS.map((block) => (
        <CheckBlock progress={progress} fill={tick} {...block} key={block.at} />
      ))}
      <motion.path
        d="M6.7 11.8 13.6 4.9"
        stroke={tick}
        strokeWidth={2}
        style={{ pathLength: strokeLength, opacity: strokeOpacity }}
      />
    </g>
  );
};

const CLIP_TYPE = PropTypes.shape({
  start: PropTypes.number.isRequired,
  getProgress: PropTypes.func.isRequired,
});

TestIcon.propTypes = {
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  spinner: CLIP_TYPE.isRequired,
  check: CLIP_TYPE.isRequired,
};

const Test = ({ number, name, time: seconds, y }) => {
  const { clips } = useScene();
  const spinner = clips[`spinner-${number}`];
  const check = clips[`check-${number}`];
  const nameColor = useMutedColor(GRAY_98, GRAY_50);
  const secondsColor = useMutedColor(GRAY_50, GRAY_40);
  // The name is there at once, together with its spinner.
  const nameOpacity = useTimed((time) => (time >= spinner.start ? 1 : 0));
  const secondsOpacity = useTimed((time) => (time >= check.start ? 1 : 0));

  return (
    <>
      <TestIcon x={308} y={y} spinner={spinner} check={check} />
      <motion.g style={{ opacity: nameOpacity }}>
        <Label x={336} y={y + 14} fill={nameColor}>
          {name}
        </Label>
      </motion.g>
      <motion.g style={{ opacity: secondsOpacity }}>
        <Label x={562} y={y + 11.5} size={11} fill={secondsColor} mono>
          {seconds}
        </Label>
      </motion.g>
    </>
  );
};

Test.propTypes = {
  number: PropTypes.number.isRequired,
  name: PropTypes.string.isRequired,
  time: PropTypes.string.isRequired,
  y: PropTypes.number.isRequired,
};

// A new status lights up the whole label, its letters settle from left to right, and then the
// label calms down to its usual dark tint.

// How many times the letters change before they settle.
const STATUS_LETTER_STEPS = 10;
// The text switches from black to its color in one step, while both are readable on the label.
const STATUS_TEXT_SWITCH = 0.45;
// Geist Mono at 11px: every character has the same width.
const STATUS_CHARACTER_WIDTH = 6.6;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

const getStatusWidth = (label) => Math.ceil(label.length * STATUS_CHARACTER_WIDTH + 12);

const getStatusText = (label, progress) => {
  const step = Math.floor(clamp(progress) * STATUS_LETTER_STEPS);
  const settled = Math.floor((step / STATUS_LETTER_STEPS) * label.length);

  return Array.from(label, (letter, index) =>
    index < settled
      ? letter
      : ALPHABET[(step * 7 + index * 11 + label.charCodeAt(0)) % ALPHABET.length]
  ).join('');
};

const Status = ({ right, y, label, previousLabel, color, fill = color, clip, nextClip }) => {
  const { clips, settings } = useScene();
  const { start, duration, curve } = clips[clip];
  const end = nextClip ? clips[nextClip].start : Infinity;
  // The first status comes in together with its window, so there is nothing to point out.
  const isChange = Boolean(previousLabel);
  const getSettled = (time) => clamp((time - start) / settings.statusLetters);
  const textRef = useTextAt((time) => (isChange ? getStatusText(label, getSettled(time)) : label));
  const width = getStatusWidth(label);
  const startWidth = isChange ? getStatusWidth(previousLabel) : width;

  const opacity = useTimed((time) => (time >= start && time < end ? 1 : 0));
  const boxWidth = useTimed((time) => mix(startWidth, width, BOX_EASE(getSettled(time))));
  const boxX = useTransform(boxWidth, (value) => right - value);
  const textX = useTransform(boxX, (value) => value + 6);
  // The label is fully lit at first, and the curve of the clip is about how it calms down.
  const light = useTimed((time) => {
    if (!isChange) return 0;
    const calm = clamp(
      (time - start - settings.statusHold) / Math.max(duration - settings.statusHold, 1)
    );
    return 1 - (calm === 0 || calm === 1 ? calm : curve(calm));
  });
  const spark = useTimed((time) =>
    isChange ? 1 - clamp((time - start) / settings.statusSpark) : 0
  );
  const textColor = useTransform(light, (value) => (value > STATUS_TEXT_SWITCH ? BLACK : color));

  return (
    <motion.g style={{ opacity }}>
      <motion.rect attrX={boxX} y={y} width={boxWidth} height={19} fill={fill} fillOpacity={0.15} />
      <motion.rect
        attrX={boxX}
        y={y}
        width={boxWidth}
        height={19}
        fill={color}
        style={{ opacity: light }}
      />
      <motion.rect
        attrX={boxX}
        y={y}
        width={boxWidth}
        height={19}
        fill="#fff"
        style={{ opacity: spark }}
      />
      <Label attrX={textX} y={y + 13} size={11} fill={textColor} ref={textRef} mono>
        {label}
      </Label>
    </motion.g>
  );
};

Status.propTypes = {
  right: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  previousLabel: PropTypes.string,
  color: PropTypes.string.isRequired,
  fill: PropTypes.string,
  clip: PropTypes.string.isRequired,
  nextClip: PropTypes.string,
};

/** Status in the corner of a window. `states` follow each other. */
const StatusTag = ({ right, y, states }) =>
  states.map((state, index) => (
    <Status
      right={right}
      y={y}
      previousLabel={states[index - 1]?.label}
      nextClip={states[index + 1]?.clip}
      {...state}
      key={state.label}
    />
  ));

const CUBE_COLUMNS = 17;
const CUBE_ROWS = 5;
const CUBE_STEP = 16;

// The lit cubes of the finished app: color, column, row. During the build each one lights up once,
// right in its place, from left to right.
const LIT_CUBES = [
  [GREEN, 1, 1],
  ['#e4f1eb', 2, 3],
  ['#e4f1eb', 3, 0],
  [GRAY_40, 4, 2],
  ['#e4f1eb', 6, 1],
  [GREEN, 6, 4],
  ['#e4f1eb', 8, 2],
  [GRAY_40, 9, 0],
  ['#e4f1eb', 9, 4],
  [GREEN, 10, 3],
  [GREEN, 12, 1],
  [GRAY_40, 13, 3],
  ['#e4f1eb', 15, 0],
  ['#e4f1eb', 15, 4],
  [GREEN, 16, 2],
];

const getCube = (column, row) => ({
  x: 284 + column * CUBE_STEP,
  y: 113 + row * CUBE_STEP,
  width: 12,
  height: 12,
});

const Cubes = () => (
  <>
    {Array.from({ length: CUBE_COLUMNS * CUBE_ROWS }, (_, cell) => (
      <rect
        {...getCube(cell % CUBE_COLUMNS, Math.floor(cell / CUBE_COLUMNS))}
        fill={GRAY_15}
        // The grid never changes its order.

        key={cell}
      />
    ))}
    {LIT_CUBES.map(([color, column, row], index) => (
      <Item clip="cubes" index={index} count={LIT_CUBES.length} fade={0.5} key={`${column}-${row}`}>
        <rect {...getCube(column, row)} fill={color} />
      </Item>
    ))}
  </>
);

const Pin = ({ clip, x, isDeleted = false }) => {
  const { start, getProgress } = useScene().clips[clip];
  const stroke = useMutedColor(GREEN, isDeleted ? GRAY_40 : GREEN);
  const opacity = useTimed((time) => (time >= start ? 1 : 0));
  const radius = useTimed((time) => 4 * getProgress(time));

  return (
    <motion.circle cx={x} cy={272.5} r={radius} fill={PANEL} stroke={stroke} style={{ opacity }} />
  );
};

Pin.propTypes = {
  clip: PropTypes.string.isRequired,
  x: PropTypes.number.isRequired,
  isDeleted: PropTypes.bool,
};

const Production = () => (
  <>
    <rect x={32} y={256} width={128} height={32} rx={16} fill="#fff" />
    <path
      d="M52.5026 270.917c-2.0583 0-4.1708-.379-5.4167-1.3v2.384c0 1.462 2.8167 2.166 5.4167 2.166s5.4167-.704 5.4167-2.166v-2.384c-1.2459.921-3.3584 1.3-5.4167 1.3Zm0 4.336c-2.0583 0-4.1708-.379-5.4167-1.3v2.383c0 1.463 2.8167 2.167 5.4167 2.167s5.4167-.704 5.4167-2.167v-2.383c-1.2459.921-3.3584 1.3-5.4167 1.3Zm0-9.753c-2.6 0-5.4167.704-5.4167 2.167 0 1.462 2.8167 2.166 5.4167 2.166s5.4167-.704 5.4167-2.166c0-1.463-2.8167-2.167-5.4167-2.167Z"
      fill={BLACK}
    />
    <Label
      className="font-medium"
      x={67}
      y={276}
      size={14}
      fill={BLACK}
      letterSpacing="-0.04em"
      mono
    >
      production
    </Label>
  </>
);

const Definitions = () => (
  <defs>
    {/* Production and the merged line fade out evenly at the edge, with no brighter joint. */}
    <linearGradient id="branching-fade" x1="616" x2="656" gradientUnits="userSpaceOnUse">
      <stop stopColor="#fff" />
      <stop offset="0.2" stopColor="#fff" stopOpacity="0.896" />
      <stop offset="0.4" stopColor="#fff" stopOpacity="0.648" />
      <stop offset="0.6" stopColor="#fff" stopOpacity="0.352" />
      <stop offset="0.8" stopColor="#fff" stopOpacity="0.104" />
      <stop offset="1" stopColor="#fff" stopOpacity="0" />
    </linearGradient>
    <mask
      id="branching-fade-mask"
      maskUnits="userSpaceOnUse"
      x="160"
      y="130"
      width="496"
      height="160"
    >
      <rect x="160" y="130" width="496" height="160" fill="url(#branching-fade)" />
    </mask>
    <linearGradient id="branching-tail" x1="600" x2="656" gradientUnits="userSpaceOnUse">
      <stop stopColor={GRAY_40} />
      <stop offset="1" stopColor={GRAY_40} stopOpacity="0" />
    </linearGradient>
  </defs>
);

/**
 * The whole scene at one moment. `time` is a motion value in ms from the start of the loop. Everything
 * but production fades with `opacity` when the loop starts again.
 */
export const BranchingWorkflowsScene = ({ time, opacity, timeline }) => {
  const scene = useMemo(() => {
    const clips = Object.entries(timeline.clips).map(([id, clip]) => [id, createClip(clip)]);
    return { time, settings: timeline.settings, clips: Object.fromEntries(clips) };
  }, [time, timeline]);

  return (
    <SceneContext.Provider value={scene}>
      <Definitions />
      <g mask="url(#branching-fade-mask)">
        <rect x={160} y={272} width={496} height={1} fill={GREEN} />
        <motion.g style={{ opacity }}>
          <Line clip="merge-line" d={MERGE} stroke={GREEN} />
        </motion.g>
      </g>
      <motion.g style={{ opacity }}>
        <Line clip="preview-line" d={PREVIEW_BRANCH} stroke={GREEN} />
        <Fade hide="delete">
          <Line clip="ci-line" d={CI_BRANCH} stroke={GREEN} />
        </Fade>
        <Fade show="delete">
          <path d={CI_BRANCH} stroke={GRAY_40} strokeDasharray="5 5" />
          <path d="M592 396.5h64" stroke="url(#branching-tail)" strokeDasharray="5 5" />
        </Fade>
        <Pin clip="preview-pin" x={176.5} />
        <Pin clip="ci-pin" x={208.5} isDeleted />

        <Window clip="preview-window" x={268} y={56} title="PR preview">
          <StatusTag
            right={557}
            y={67}
            states={[
              { label: 'building', color: ORANGE, clip: 'preview-window' },
              { label: 'ready', color: MINT, fill: GREEN, clip: 'status-ready' },
              { label: 'merged', color: MINT, fill: GREEN, clip: 'status-merged' },
            ]}
          />
          <Cubes />
          <Services x={284} y={205} />
        </Window>

        <Window clip="ci-window" x={292} y={304} title="CI tests" isDeleted>
          <StatusTag
            right={581}
            y={315}
            states={[
              { label: 'running', color: ORANGE, clip: 'ci-window' },
              { label: 'passed', color: MINT, fill: GREEN, clip: 'status-passed' },
              { label: 'deleted', color: GRAY_60, clip: 'status-deleted' },
            ]}
          />
          {TESTS.map((test, index) => (
            <Test number={index + 1} y={363 + index * 28} {...test} key={test.name} />
          ))}
          <Services x={308} y={453} isDeleted />
        </Window>
      </motion.g>
      <Production />
    </SceneContext.Provider>
  );
};

BranchingWorkflowsScene.propTypes = {
  time: PropTypes.shape({ get: PropTypes.func.isRequired }).isRequired,
  opacity: PropTypes.object.isRequired,
  timeline: PropTypes.shape({
    settings: PropTypes.objectOf(PropTypes.number).isRequired,
    clips: PropTypes.objectOf(
      PropTypes.shape({
        start: PropTypes.number.isRequired,
        duration: PropTypes.number.isRequired,
        ease: PropTypes.arrayOf(PropTypes.number).isRequired,
      })
    ).isRequired,
  }).isRequired,
};

const LoopingScene = () => {
  const time = useTransform(useTime(), (seconds) => seconds * 1000);

  return <BranchingWorkflowsScene time={time} opacity={useLoopOpacity()} timeline={TIMELINE} />;
};

const BranchingWorkflows = () => (
  <Timeline duration={TIMELINE.duration / 1000} reset={TIMELINE.settings.exitFade / 1000}>
    <Stripes />
    <Canvas>
      <LoopingScene />
    </Canvas>
  </Timeline>
);

export default BranchingWorkflows;
