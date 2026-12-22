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
import TIMELINE from './agent-plan-timeline.json';

// The static illustration (agent-plan.svg) stays on the page under this scene, so the cards
// and their figures never move. The scene draws only the graphics below the figures, in the
// same coordinates as the SVG, and at the start of the loop it looks exactly like it. If the SVG
// changes, update the geometry here to match.
//
// The cards don't depend on each other. Each one is a loop about its own figure: the usage chart
// runs on and is green where it is being drawn (PRICING), new projects push the others out of the
// grid and never fill it up (LIMITS), and a light runs along the full credit bar up to $25K
// (INCENTIVES). Nothing ever leaves the cards empty.
//
// The motion follows the homepage: a new node pops up in its place, the light moves cell by cell at
// a steady pace, and what is new cools down.
const STAGE = { width: 576, height: 236 };

const clamp = (value) => Math.min(Math.max(value, 0), 1);
// Colors are RGB, `from` is what is new and `to` is what it cools down to.
const blend = ({ from, to }, progress) =>
  `rgb(${from.map((value, index) => Math.round(value + (to[index] - value) * progress)).join(', ')})`;
const lerp = (from, to, progress) => from + (to - from) * progress;
const createIndexes = (length) => Array.from({ length }, (_, index) => index);

// --- PRICING: the usage chart ---
// Each step of the line is `width` wide and runs at `y`.
const CHART = {
  x: 20,
  width: 136,
  steps: [
    { width: 19.4, y: 186 },
    { width: 19.5, y: 198 },
    { width: 19.4, y: 176 },
    { width: 19.4, y: 206 },
    { width: 9.7, y: 190 },
    { width: 19.5, y: 168 },
    { width: 19.4, y: 194 },
    { width: 9.7, y: 180 },
  ],
  color: '#61646B',
  newColor: '#34D59A',
};
// The right end of the chart, where new usage comes in. The green fades out to the left.
const TINT_BOX = { x: 104, y: 150, width: 70, height: 76 };
const CHART_LINE = CHART.steps.map(({ width, y }) => `${y}h${width}`).join('V');
const CHART_PATH = `M${CHART.x} ${CHART_LINE}`;
// The line and its copy on the right, which takes its place as it moves away.
const CHART_LOOP_PATH = `${CHART_PATH}V${CHART_LINE}`;

// --- LIMITS: the grid of projects ---
const GRID = { x: 220.5, y: 160.5, size: 16, pitchX: 23, pitchY: 25, rows: 2 };
// The grid fades out to the right. A project that moves past the last column is gone.
const COLUMN_OPACITY = [1, 1, 1, 0.75, 0.5, 0.25];
const getColumnOpacity = (position) => {
  const column = Math.floor(position);
  return lerp(COLUMN_OPACITY[column] ?? 0, COLUMN_OPACITY[column + 1] ?? 0, position - column);
};
// The projects that are there when the loop starts, the same as in the static illustration.
const OLD_PROJECTS = COLUMN_OPACITY.flatMap((_, column) =>
  createIndexes(GRID.rows).map((row) => ({ row, column }))
);
const getProjectIds = (clips) => Object.keys(clips).filter((id) => id.startsWith('project-'));
// How fast a new project shows up as it starts to grow, in ms.
const PROJECT_FADE_MS = 67;
const PROJECT_COLOR = {
  fill: { from: [255, 255, 255], to: [19, 20, 21] },
  stroke: { from: [255, 255, 255], to: [73, 75, 80] },
};

// --- INCENTIVES: the credit bar ---
const BAR = { x: 420, y: 160, height: 12, cell: 11, color: '#34D59A', lightColor: '#E4F1EB' };
const BAR_CELLS = createIndexes(12);
const BAR_WIDTH = BAR.cell * BAR_CELLS.length;
const TICKS = [420, 453, 486, 519, 551];
// "$25K" under the end of the bar, the same outlines as in the SVG
const LABEL = {
  color: { from: [255, 255, 255], to: [121, 125, 134] },
  path: 'M528.893 200.99v-9.79h.814v9.79zm.528-.814q-.825 0-1.463-.341a2.73 2.73 0 0 1-1.023-.935 3 3 0 0 1-.451-1.397l.99-.066q.077.584.33.99.264.407.671.616.418.209.968.209t.924-.132a1.2 1.2 0 0 0 .561-.407q.198-.275.198-.649t-.165-.627q-.165-.264-.638-.473-.462-.22-1.386-.462-.815-.22-1.32-.517-.495-.297-.726-.704a1.9 1.9 0 0 1-.22-.935q0-.66.308-1.144a2.07 2.07 0 0 1 .902-.748q.584-.264 1.386-.264.803 0 1.375.308t.902.858q.34.538.429 1.254l-.99.066a2.2 2.2 0 0 0-.275-.825 1.4 1.4 0 0 0-.572-.539q-.363-.198-.891-.198-.726 0-1.155.319-.429.308-.429.869 0 .363.154.605.165.23.572.418a10 10 0 0 0 1.144.385q.957.264 1.518.572.572.297.814.726.253.429.253 1.078 0 .616-.341 1.089a2.24 2.24 0 0 1-.946.737q-.605.264-1.408.264m3.505-.176q0-.825.253-1.485.264-.671.913-1.276.66-.605 1.826-1.221.539-.287.869-.528t.484-.517q.153-.275.154-.671a1.36 1.36 0 0 0-.176-.704 1.2 1.2 0 0 0-.528-.484q-.342-.176-.858-.176-.825 0-1.309.429-.474.429-.594 1.221l-.99-.066q.132-1.144.88-1.826.747-.682 2.013-.682.802 0 1.375.286.572.286.869.803.308.506.308 1.177a2.5 2.5 0 0 1-.198 1.034q-.198.43-.671.803-.462.374-1.276.803a7.7 7.7 0 0 0-1.188.759 3.8 3.8 0 0 0-.726.748q-.243.352-.264.649h4.334V200zm9.103.176q-.758 0-1.331-.275a2.3 2.3 0 0 1-.902-.77 2.4 2.4 0 0 1-.385-1.144l.99-.066q.088.66.517 1.001.44.33 1.111.33.76 0 1.21-.462.462-.473.462-1.298 0-.55-.198-.946a1.37 1.37 0 0 0-.572-.616q-.363-.22-.88-.22-.462 0-.891.231-.417.22-.605.638h-1.012l.517-4.389h4.158v.924h-3.289l-.352 2.882-.176-.176q.177-.34.462-.561.287-.22.627-.33.352-.121.693-.121.748 0 1.309.352.573.341.88.946.32.605.319 1.386 0 .781-.341 1.397a2.44 2.44 0 0 1-.946.946q-.594.34-1.375.341m4.594-2.662v-1.276l3.388-4.048h1.166zm-.836 2.486v-7.81h.946V200zm4.334 0-2.728-3.96.66-.682 3.234 4.642z',
};

// How far a clip is at a given time, from 0 to 1, after its curve. `hold` delays the curve.
const createClip = ({ start, duration, ease }, hold = 0) => {
  const curve = cubicBezier(...ease);

  return (time) => {
    const progress = clamp((time - start - hold) / Math.max(duration - hold, 1));
    return progress === 0 || progress === 1 ? progress : curve(progress);
  };
};

// Turns the timeline into a function that returns everything that changes in the scene at a
// given time.
const createScene = ({ chart, project, credits, clips }) => {
  const chartRun = createClip(clips.chart);
  const lightRun = createClip(clips.light);
  const label = createClip(clips.label, credits.hold);
  const lightEnd = clips.light.start + clips.light.duration;

  // A new project moves its row one column to the right, then grows in the gap.
  const newProjects = getProjectIds(clips).map((id, index) => ({
    index,
    row: index % GRID.rows,
    start: clips[id].start,
    push: createClip(clips[id]),
    grow: createClip(clips[id], project.delay),
  }));
  const getPushes = (row, isLater = () => true) =>
    newProjects.filter((other) => other.row === row && isLater(other)).map(({ push }) => push);
  const projects = [
    ...OLD_PROJECTS.map(({ row, column }) => ({ column, pushes: getPushes(row) })),
    ...newProjects.map(({ index, row, start, grow }) => ({
      column: 0,
      start,
      grow,
      pushes: getPushes(
        row,
        (other) => other.start > start || (other.start === start && other.index > index)
      ),
    })),
  ];

  // The light jumps from cell to cell; the curve of its clip only sets the rhythm.
  const lightStarts = BAR_CELLS.map((cell) => {
    let time = clips.light.start;
    while (time < lightEnd && lightRun(time) < cell / BAR_CELLS.length) time += 1;
    return time;
  });

  return (time) => {
    const turns = chartRun(time) * chart.turns;

    return {
      chartX: -(turns % 1) * CHART.width,
      projects: projects.map(({ column, pushes, start, grow }) => {
        const position = pushes.reduce((sum, push) => sum + push(time), column);
        // Old projects have no start: they are there from the beginning and already gray
        const isNew = start !== undefined;
        const progress = isNew
          ? clamp((time - start - project.hold) / Math.max(project.cool, 1))
          : 1;
        const cooled = lerp(1 - project.brightness, 1, progress);

        return {
          x: position * GRID.pitchX,
          scale: isNew ? lerp(project.scale, 1, grow(time)) : 1,
          opacity:
            getColumnOpacity(position) *
            (isNew ? clamp((time - start - project.delay) / PROJECT_FADE_MS) : 1),
          fill: blend(PROJECT_COLOR.fill, cooled),
          stroke: blend(PROJECT_COLOR.stroke, cooled),
        };
      }),
      light: lightStarts.map((start, cell) => {
        if (time < start) return 0;
        return 1 - clamp((time - (lightStarts[cell + 1] ?? lightEnd)) / Math.max(credits.trail, 1));
      }),
      labelColor: blend(LABEL.color, time < clips.label.start ? 1 : label(time)),
    };
  };
};

// The line at rest and the line that moves. Between the turns it is the static one, without the
// riser that joins it to its copy.
const ChartLine = ({ scene, ...props }) => {
  const x = useTransform(scene, ({ chartX }) => chartX);
  const restOpacity = useTransform(scene, ({ chartX }) => (chartX === 0 ? 1 : 0));
  const moveOpacity = useTransform(scene, ({ chartX }) => (chartX === 0 ? 0 : 1));

  return (
    <g clipPath="url(#agent-plan-chart)" {...props}>
      <m.path d={CHART_PATH} style={{ opacity: restOpacity }} />
      <m.path d={CHART_LOOP_PATH} style={{ x, opacity: moveOpacity }} />
    </g>
  );
};

ChartLine.propTypes = { scene: PropTypes.object.isRequired };

const Project = ({ scene, index, row }) => {
  const x = useTransform(scene, ({ projects }) => projects[index].x);
  const scale = useTransform(scene, ({ projects }) => projects[index].scale);
  const opacity = useTransform(scene, ({ projects }) => projects[index].opacity);
  const fill = useTransform(scene, ({ projects }) => projects[index].fill);
  const stroke = useTransform(scene, ({ projects }) => projects[index].stroke);

  return (
    <m.rect
      x={GRID.x}
      y={GRID.y + row * GRID.pitchY}
      width={GRID.size}
      height={GRID.size}
      style={{ x, scale, opacity, fill, stroke }}
    />
  );
};

Project.propTypes = {
  scene: PropTypes.object.isRequired,
  index: PropTypes.number.isRequired,
  row: PropTypes.number.isRequired,
};

const BarLight = ({ scene, index }) => {
  const opacity = useTransform(scene, ({ light }) => light[index]);

  return (
    <m.rect
      x={BAR.x + index * BAR.cell}
      y={BAR.y}
      width={BAR.cell}
      height={BAR.height}
      fill={BAR.lightColor}
      style={{ opacity }}
    />
  );
};

BarLight.propTypes = { scene: PropTypes.object.isRequired, index: PropTypes.number.isRequired };

// The whole picture at the moment `time` holds.
export const AgentPlanScene = ({ time, timeline, alt }) => {
  const getScene = useMemo(() => createScene(timeline), [timeline]);
  const scene = useTransform(time, getScene);
  const labelColor = useTransform(scene, (values) => values.labelColor);
  const newProjects = useMemo(() => getProjectIds(timeline.clips), [timeline]);

  return (
    <LazyMotion features={domAnimation}>
      <div className="relative w-full">
        <Image
          className="h-auto w-full"
          src="/images/pages/use-cases/agent-plan.svg"
          width={STAGE.width}
          height={STAGE.height}
          alt={alt}
          loading="eager"
          fetchPriority="high"
          unoptimized
        />
        <svg
          className="pointer-events-none absolute inset-0 size-full motion-reduce:hidden"
          viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
          fill="none"
          aria-hidden
        >
          <defs>
            <clipPath id="agent-plan-chart">
              <rect x={CHART.x} width={CHART.width} height={STAGE.height} />
            </clipPath>
            <linearGradient
              id="agent-plan-tint-fade"
              gradientUnits="userSpaceOnUse"
              x1={TINT_BOX.x}
              x2={CHART.x + CHART.width}
              y1="0"
              y2="0"
            >
              <stop stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#fff" />
            </linearGradient>
            <mask id="agent-plan-tint" maskUnits="userSpaceOnUse" {...TINT_BOX}>
              <rect {...TINT_BOX} fill="url(#agent-plan-tint-fade)" />
            </mask>
          </defs>

          {/* Covers that hide the static graphics */}
          <path
            d="M18 158h140v50H18zM218 158h156v46H218zM418 158h137v28H418zM525 186h31v17h-31z"
            fill="#000"
          />

          {/* Usage, and a green copy over its right end */}
          <ChartLine scene={scene} stroke={CHART.color} />
          <g mask="url(#agent-plan-tint)" opacity={timeline.chart.tint}>
            <ChartLine scene={scene} stroke={CHART.newColor} />
          </g>

          {/* Projects, old and new */}
          {OLD_PROJECTS.map(({ row, column }, index) => (
            <Project scene={scene} index={index} row={row} key={`${row}-${column}`} />
          ))}
          {newProjects.map((id, index) => (
            <Project
              scene={scene}
              index={OLD_PROJECTS.length + index}
              row={index % GRID.rows}
              key={id}
            />
          ))}

          {/* Credits */}
          <rect x={BAR.x} y={BAR.y} width={BAR_WIDTH} height={BAR.height} fill={BAR.color} />
          {BAR_CELLS.map((index) => (
            <BarLight scene={scene} index={index} key={index} />
          ))}
          {TICKS.map((x) => (
            <path d={`M${x} 178h1v6h-1z`} fill="#494B50" key={x} />
          ))}
          <path d={`M${BAR.x} 178h${BAR_WIDTH}v1H${BAR.x}z`} fill="#303236" />
          <m.path d={LABEL.path} style={{ fill: labelColor }} />
        </svg>
      </div>
    </LazyMotion>
  );
};

AgentPlanScene.propTypes = {
  time: PropTypes.object.isRequired,
  timeline: PropTypes.shape({
    duration: PropTypes.number.isRequired,
    chart: PropTypes.shape({ turns: PropTypes.number, tint: PropTypes.number }).isRequired,
    project: PropTypes.shape({
      delay: PropTypes.number,
      scale: PropTypes.number,
      brightness: PropTypes.number,
      hold: PropTypes.number,
      cool: PropTypes.number,
    }).isRequired,
    credits: PropTypes.shape({ trail: PropTypes.number, hold: PropTypes.number }).isRequired,
    clips: PropTypes.objectOf(
      PropTypes.shape({
        start: PropTypes.number.isRequired,
        duration: PropTypes.number.isRequired,
        ease: PropTypes.arrayOf(PropTypes.number).isRequired,
      })
    ).isRequired,
  }).isRequired,
  alt: PropTypes.string.isRequired,
};

const AgentPlan = ({ alt }) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [ref, isInView] = useInView({ threshold: 0.2 });
  const time = useMotionValue(0);
  const isPlaying = prefersReducedMotion === false && isInView;

  // The browser gives no frames to a hidden tab, so the time stops there by itself.
  useEffect(() => {
    if (!isPlaying) return undefined;

    const tick = ({ delta }) => time.set((time.get() + delta) % TIMELINE.duration);
    frame.update(tick, true);

    return () => cancelFrame(tick);
  }, [isPlaying, time]);

  return (
    <div className="pointer-events-none w-full select-none" ref={ref}>
      <AgentPlanScene time={time} timeline={TIMELINE} alt={alt} />
    </div>
  );
};

AgentPlan.propTypes = { alt: PropTypes.string.isRequired };

export default AgentPlan;
