'use client';

import { motion, useMotionValueEvent } from 'framer-motion';
import PropTypes from 'prop-types';
import { useRef } from 'react';

import cubicBezierEasing from 'utils/cubic-bezier-easing';

import { Canvas, Label } from './shared';
import { createRandom, mix, progress, RESET } from './timeline';
import { Appear, Timeline, useTime, useTimed } from './timeline-context';

const COLUMNS = 31;
const ROWS = 18;
const CELL = 16;
const STEP = 20;
const LEFT = 20;
const BASELINE = 488;
const TOP = BASELINE - ROWS * STEP + 4;

// Moments of the story, in seconds.
// The rise repeats the database card on the homepage: demand goes first, compute follows when demand
// is already there.
const DEMAND_GROWS = 0.27;
const DEMAND_RISE = 0.9;
const SCALING = 0.9;
const COMPUTE_GROWS = 1.13;
const COMPUTE_RISE = 1.03;
const AUTOSCALING = 2.03;
// Demand drops and takes compute down with it, in one movement.
const DEMAND_DROPS = AUTOSCALING + 1.1;
const COMPUTE_DROPS = DEMAND_DROPS + 0.18;
const DROP_DURATION = 0.48;
const DROP_SPREAD = 0.25;
const SCALE_TO_ZERO = COMPUTE_DROPS + DROP_DURATION + DROP_SPREAD;
// The loop has no cut. The spike settles down to the usual load, requests come back to the idle
// columns, and compute follows them up from zero. The last frame is the first one.
const LOAD_RETURNS = SCALE_TO_ZERO + 3;
const SETTLE_DURATION = 1.2;
const COMPUTE_RETURNS = LOAD_RETURNS + 0.2;
// The timeline adds two resets to the loop. The first one covers the end of this movement, the second
// one is a rest on the first frame.
const DURATION = COMPUTE_RETURNS + SETTLE_DURATION - RESET;

// Column heights in cells, from left to right. Compute is the top of the green cells.
const BURST_DEMAND = [4, 6, 8, 11, 13, 11, 10, 12, 15, 13, 11, 8, 5, 3];
const BURST_COMPUTE = [9, 11, 13, 14, 16, 17, 17, 17, 17, 17, 17, 15, 13, 11];
const repeat = (value, count) => Array(count).fill(value);

const DEMAND = {
  calm: [
    4, 5, 6, 5, 5, 4, 4, 3, 3, 3, 3, 3, 4, 3, 2, 2, 2, 1, 1, 1, 1, 3, 4, 4, 4, 4, 4, 5, 5, 6, 7,
  ],
  burst: [...BURST_DEMAND, 2, 2, 3, ...repeat(4, 9), 5, 7, 8, 6, 7],
  idle: [...BURST_DEMAND, 2, 1, ...repeat(0, 15)],
};

const COMPUTE = {
  calm: [
    ...repeat(9, 5),
    ...repeat(6, 7),
    ...repeat(7, 2),
    ...repeat(6, 3),
    ...repeat(5, 5),
    ...repeat(6, 4),
    ...repeat(8, 3),
    ...repeat(9, 2),
  ],
  burst: [...BURST_COMPUTE, ...repeat(6, 12), 8, 10, 10, 9, 9],
  idle: [...BURST_COMPUTE, 6, 4, 2, 1, ...repeat(0, 13)],
};

// The first of the columns that are scaled to zero.
const ZERO_FROM = 18;

// Colors of the demand cells, from the bottom row up.
const DEMAND_COLORS = [
  '#292b2e',
  '#2c2e31',
  '#2e3034',
  '#313337',
  '#343639',
  '#36383c',
  '#393b3f',
  '#3c3e42',
  '#3e4045',
  '#414348',
  '#44464a',
  '#46484d',
  '#494b50',
];

// The edge of the chart is soft: the outer columns are blurred, the first one more.
const COLUMN_GROUPS = [
  { columns: [0, 30], blur: 1.7 },
  { columns: [1, 29], blur: 0.7 },
  { columns: Array.from({ length: COLUMNS - 4 }, (_, index) => index + 2) },
];

// The rise is measured cell by cell from the database card on the homepage. One common level goes up
// and slows down, and each cell switches on a little before or after the level reaches it.
const RISE_POWER = 2.6;
const random = createRandom(7);

/** The moments when the cells of every column switch on. A cell that is on stays on. */
const getRiseTimes = (from, to, start, duration, spread) => {
  const bottom = Math.min(...from);
  const top = Math.max(...to);

  return from.map((height, column) => {
    let previous = start;

    return Array.from({ length: Math.max(0, to[column] - height) }, (_, index) => {
      const level = (height + index + 0.5 - bottom) / (top - bottom);
      const time = start + duration * (1 - (1 - level) ** (1 / RISE_POWER));
      previous = Math.max(previous, time + (random() * 2 - 1) * spread);

      return previous;
    });
  });
};

const DEMAND_TIMES = getRiseTimes(DEMAND.calm, DEMAND.burst, DEMAND_GROWS, DEMAND_RISE, 0.045);
const COMPUTE_TIMES = getRiseTimes(COMPUTE.calm, COMPUTE.burst, COMPUTE_GROWS, COMPUTE_RISE, 0.08);

const rise = (from, times, time) =>
  from.map((height, column) => height + times[column].filter((moment) => moment <= time).length);

// Columns fall faster and faster, the right ones first.
const DROP_POWER = 2.8;
const FIRST_DROP = BURST_DEMAND.length;
const getDropStart = (column, start) =>
  start + ((COLUMNS - 1 - column) / (COLUMNS - 1 - FIRST_DROP)) * DROP_SPREAD;

const drop = (from, to, time, start) =>
  from.map((height, column) =>
    height === to[column]
      ? height
      : Math.round(
          mix(
            height,
            to[column],
            progress(time, getDropStart(column, start), DROP_DURATION) ** DROP_POWER
          )
        )
  );

// A soft start and a soft stop: cubic-bezier(0.4, 0, 0.3, 1) with the axes swapped, because it turns
// the level into the moment when the level is reached.
const SETTLE_TIME = cubicBezierEasing([0, 0.4, 1, 0.3]);

/** The moments when the columns go down or up by one cell on the way back to the first frame. */
const getSettleTimes = (from, to, fallStart, riseStart) => {
  const top = Math.max(...from);
  const low = Math.min(...to.filter((target, column) => target < from[column]));
  const high = Math.max(...to.filter((target, column) => target > from[column]));

  return from.map((height, column) => {
    const target = to[column];
    const isFalling = target < height;
    const start = isFalling ? fallStart : riseStart;
    let previous = start;

    return Array.from({ length: Math.abs(target - height) }, (_, index) => {
      const level = isFalling
        ? (top - height + index + 0.5) / (top - low)
        : (height + index + 0.5) / high;
      const time = start + SETTLE_DURATION * SETTLE_TIME(level) + (random() * 2 - 1) * 0.05;
      previous = Math.min(Math.max(previous, time), start + SETTLE_DURATION);

      return previous;
    });
  });
};

// Compute goes down together with demand, but comes back from zero only after it.
const DEMAND_SETTLES = getSettleTimes(DEMAND.idle, DEMAND.calm, LOAD_RETURNS, LOAD_RETURNS);
const COMPUTE_SETTLES = getSettleTimes(
  COMPUTE.idle,
  COMPUTE.calm,
  LOAD_RETURNS + 0.04,
  COMPUTE_RETURNS
);

const settle = (from, to, times, time) =>
  from.map(
    (height, column) =>
      height +
      Math.sign(to[column] - height) * times[column].filter((moment) => moment <= time).length
  );

/** The moment when the last compute cell of a column goes off. */
const getZeroTime = (column) =>
  getDropStart(column, COMPUTE_DROPS) +
  DROP_DURATION * (1 - 0.5 / COMPUTE.burst[column]) ** (1 / DROP_POWER);

const getHeights = (time) => {
  let demand;
  let compute;

  if (time < DEMAND_DROPS) demand = rise(DEMAND.calm, DEMAND_TIMES, time);
  else if (time < LOAD_RETURNS) demand = drop(DEMAND.burst, DEMAND.idle, time, DEMAND_DROPS);
  else demand = settle(DEMAND.idle, DEMAND.calm, DEMAND_SETTLES, time);

  if (time < COMPUTE_DROPS) compute = rise(COMPUTE.calm, COMPUTE_TIMES, time);
  else if (time < LOAD_RETURNS) compute = drop(COMPUTE.burst, COMPUTE.idle, time, COMPUTE_DROPS);
  else compute = settle(COMPUTE.idle, COMPUTE.calm, COMPUTE_SETTLES, time);

  return { demand, compute: compute.map((height, column) => Math.max(height, demand[column])) };
};

const getX = (column) => LEFT + column * STEP;
// A bar ends in the middle of the gap above its last cell. At the edge of the gap its color would
// show through as a thin line on screens with a fractional scale.
const getBar = (bottom, top) => ({
  y: BASELINE - top * STEP + 2,
  height: Math.max(0, (top - bottom) * STEP - 2),
});
const INITIAL = getHeights(0);

/** The last compute cell of a column does not go off at once, it fades out. */
const LastCell = ({ column }) => {
  const zeroTime = getZeroTime(column);
  const opacity = useTimed((time) => (time < zeroTime ? 0 : 1 - progress(time, zeroTime, 0.35)));

  return (
    <motion.rect
      x={getX(column)}
      y={BASELINE - CELL}
      width={CELL}
      height={CELL}
      fill="url(#bursty-compute)"
      style={{ opacity }}
    />
  );
};

LastCell.propTypes = {
  column: PropTypes.number.isRequired,
};

const Chart = () => {
  const demandRefs = useRef([]);
  const computeRefs = useRef([]);
  const drawnRef = useRef(INITIAL);

  useMotionValueEvent(useTime(), 'change', (time) => {
    const next = getHeights(time);
    const drawn = drawnRef.current;

    next.compute.forEach((compute, column) => {
      const demand = next.demand[column];
      if (demand === drawn.demand[column] && compute === drawn.compute[column]) return;

      const demandBar = getBar(0, demand);
      const computeBar = getBar(demand, compute);
      demandRefs.current[column].setAttribute('y', demandBar.y);
      demandRefs.current[column].setAttribute('height', demandBar.height);
      computeRefs.current[column].setAttribute('y', computeBar.y);
      computeRefs.current[column].setAttribute('height', computeBar.height);
    });

    drawnRef.current = next;
  });

  return (
    <>
      {COLUMN_GROUPS.map(({ columns, blur }) => (
        <g filter={blur ? `url(#bursty-blur-${columns[0]})` : undefined} key={columns[0]}>
          {columns.map((column) => {
            const demand = INITIAL.demand[column];

            return (
              <g key={column}>
                <rect
                  x={getX(column)}
                  width={CELL}
                  fill="url(#bursty-demand)"
                  {...getBar(0, demand)}
                  ref={(node) => {
                    demandRefs.current[column] = node;
                  }}
                />
                <rect
                  x={getX(column)}
                  width={CELL}
                  fill="url(#bursty-compute)"
                  {...getBar(demand, INITIAL.compute[column])}
                  ref={(node) => {
                    computeRefs.current[column] = node;
                  }}
                />
              </g>
            );
          })}
          {/* The gaps between the rows cut the columns into cells. */}
          {columns.map((column) => (
            <path
              d={Array.from(
                { length: ROWS },
                (_, row) => `M${getX(column) - 1} ${BASELINE - row * STEP - 18}h${CELL + 2}`
              ).join('')}
              stroke="#131415"
              strokeWidth={4}
              key={column}
            />
          ))}
          {columns
            .filter((column) => column >= ZERO_FROM)
            .map((column) => (
              <LastCell column={column} key={column} />
            ))}
        </g>
      ))}
    </>
  );
};

/** The capacity of a fixed instance. It never changes, so it stays out of the loop. */
const FixedCapacity = () =>
  COLUMN_GROUPS.map(({ columns, blur }) => (
    <g filter={blur ? `url(#bursty-blur-${columns[0]})` : undefined} key={columns[0]}>
      {columns.map((column) => (
        <rect
          x={getX(column)}
          y={TOP}
          width={CELL}
          height={ROWS * STEP - 4}
          fill="url(#bursty-unused)"
          key={column}
        />
      ))}
    </g>
  ));

const Definitions = () => (
  <defs>
    {/* Capacity that a fixed instance keeps but nobody uses: one empty cell. */}
    <pattern
      id="bursty-unused"
      x={LEFT}
      y={TOP}
      width={STEP}
      height={STEP}
      patternUnits="userSpaceOnUse"
    >
      <rect width={CELL} height={CELL} fill="#1b1c1f" />
    </pattern>
    {/* The noise is stronger at the top, where it turns the green into cyan. The image holds one
        pixel per cell with the green that looks the same everywhere under the noise. */}
    <pattern
      id="bursty-compute"
      x={LEFT - 2}
      y={TOP - 2}
      width={COLUMNS * STEP}
      height={ROWS * STEP}
      patternUnits="userSpaceOnUse"
    >
      <rect width={COLUMNS * STEP} height={ROWS * STEP} fill="#39a57d" />
      <image
        href="/images/pages/use-cases/hero/compute-color.png"
        width={COLUMNS * STEP}
        height={ROWS * STEP}
        preserveAspectRatio="none"
      />
    </pattern>
    <linearGradient
      id="bursty-demand"
      x1="0"
      y1={BASELINE}
      x2="0"
      y2={BASELINE - DEMAND_COLORS.length * STEP}
      gradientUnits="userSpaceOnUse"
    >
      {DEMAND_COLORS.flatMap((color, row) => [
        <stop offset={row / DEMAND_COLORS.length} stopColor={color} key={`${color}-from`} />,
        <stop offset={(row + 1) / DEMAND_COLORS.length} stopColor={color} key={`${color}-to`} />,
      ])}
    </linearGradient>
    {COLUMN_GROUPS.filter(({ blur }) => blur).map(({ columns, blur }) => (
      <filter
        id={`bursty-blur-${columns[0]}`}
        x="0"
        y="0"
        width="656"
        height="544"
        filterUnits="userSpaceOnUse"
        colorInterpolationFilters="sRGB"
        key={columns[0]}
      >
        <feGaussianBlur stdDeviation={blur} />
      </filter>
    ))}
  </defs>
);

const Legend = () => (
  <>
    <rect x={20} y={508} width={14} height={14} fill="#39a57d" />
    <Label x={44} y={521} size={18} fill="#94979e" letterSpacing="-0.02em" mono>
      Compute
    </Label>
    <rect x={146} y={508} width={14} height={14} fill="#494b50" />
    <Label x={170} y={521} size={18} fill="#94979e" letterSpacing="-0.02em" mono>
      Demand
    </Label>
  </>
);

const LOADER_OPACITY = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3];

const Loader = () => {
  // One bar at a time, a full turn in 0.8 seconds.
  const rotate = useTimed((time) => Math.floor(Math.max(0, time) * 10) * 45);

  return (
    <motion.g style={{ rotate }}>
      {LOADER_OPACITY.map((opacity, index) => (
        <rect
          x={27.875}
          y={20}
          width={2.25}
          height={4.5}
          rx={1.125}
          fill="#afb1b6"
          opacity={opacity}
          transform={`rotate(${index * 45} 29 29)`}
          key={opacity}
        />
      ))}
    </motion.g>
  );
};

// The previous title is gone before the next one appears.
const TITLE_FADE = 0.1;

const Title = ({ from, to, icon, children }) => (
  <Appear from={from} to={to && to - TITLE_FADE} fade={TITLE_FADE}>
    {icon}
    <Label
      className="font-medium"
      x={48}
      y={35}
      size={18}
      fill="#fafafa"
      letterSpacing="-0.02em"
      mono
    >
      {children}
    </Label>
  </Appear>
);

Title.propTypes = {
  from: PropTypes.number.isRequired,
  to: PropTypes.number,
  icon: PropTypes.node.isRequired,
  children: PropTypes.string.isRequired,
};

// One static layer above the changing cells. The checker keeps its native size, otherwise its
// one-pixel pattern breaks, and it is not smoothed on dense screens.
const Noise = () => (
  <span
    className="absolute inset-0 bg-[url(/images/pages/use-cases/hero/noise.png)] bg-[length:200px_320px] mix-blend-overlay [image-rendering:pixelated]"
    style={{
      maskImage: 'url(/images/pages/use-cases/hero/noise-mask.png)',
      maskMode: 'alpha',
      maskSize: '100% 100%',
    }}
  />
);

const FixedInstance = () => (
  <>
    <path d="M20 127.5h616" stroke="#61646b" />
    <Label x={636} y={114} size={18} fill="#94979e" letterSpacing="-0.02em" textAnchor="end" mono>
      Fixed instance
    </Label>
  </>
);

const BurstyWorkloads = () => {
  // Show “Scale to zero” just before demand returns.
  const stillTime = LOAD_RETURNS - TITLE_FADE;

  return (
    <Timeline duration={DURATION} stillTime={stillTime}>
      <Canvas>
        <Definitions />
        <FixedCapacity />
        <Chart />
        <Legend />
      </Canvas>
      <Noise />
      {/* The thin line and the rotating icon would break under the checker. */}
      <Canvas>
        <FixedInstance />
        <Title from={SCALING} to={AUTOSCALING} icon={<Loader />}>
          Scaling...
        </Title>
        <Title
          from={AUTOSCALING}
          to={SCALE_TO_ZERO}
          icon={
            <path
              d="M29 20a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm4.17 7.545-4.5 4.5a1.122 1.122 0 0 1-1.59 0l-2.25-2.25a1.125 1.125 0 0 1 1.59-1.59l1.455 1.454 3.705-3.704a1.125 1.125 0 0 1 1.59 1.59Z"
              fill="#39a57d"
            />
          }
        >
          Autoscaling active
        </Title>
        <Title
          from={SCALE_TO_ZERO}
          to={LOAD_RETURNS}
          icon={<circle cx={29} cy={29} r={7.75} stroke="#494b50" strokeWidth={2.5} />}
        >
          Scale to zero
        </Title>
      </Canvas>
    </Timeline>
  );
};

export default BurstyWorkloads;
