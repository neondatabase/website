'use client';

import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import { useMedia } from 'react-use';

import cursorIcon from 'icons/lakebase/dynamic-databases/backend.svg';
import arrowImage from 'images/pages/functions/hero/arrow.svg';
import noiseImage from 'images/pages/home/backed-by/bg-noise.jpg';
import { cn } from 'utils/cn';

const POSITIONS = {
  alexIdle: ['24%', 'calc(44px + 2 * var(--card-height))'],
  samIdle: ['73%', 'calc(44px + 2 * var(--card-height))'],
  grab: ['50%', 'calc(52px + var(--card-height))'],
  drop: ['calc(50% + var(--column-step))', 'calc(52px + var(--card-height))'],
  priority: ['calc(50% - var(--column-step) / 2 + 29px)', 'calc(18px + var(--card-height))'],
  estimate: ['26px', 'calc(18px + var(--card-height))'],
};

const TIMELINE = [
  { phase: 'rest', duration: 650 },
  { phase: 'aim-at-card', duration: 500, actor: 'Alex', alex: 'grab' },
  { phase: 'grab', duration: 140, actor: 'Alex', alex: 'grab' },
  { phase: 'drag', duration: 520, actor: 'Alex', alex: 'drop' },
  { phase: 'drop', duration: 680, actor: 'Alex', alex: 'drop', completed: 1, change: 'status' },
  {
    phase: 'aim-at-priority',
    duration: 500,
    actor: 'Sam',
    alex: 'drop',
    sam: 'priority',
    completed: 1,
  },
  {
    phase: 'set-priority',
    duration: 680,
    actor: 'Sam',
    alex: 'drop',
    sam: 'priority',
    completed: 2,
    change: 'priority',
  },
  {
    phase: 'aim-at-estimate',
    duration: 500,
    actor: 'Alex',
    alex: 'estimate',
    sam: 'priority',
    completed: 2,
  },
  {
    phase: 'select-estimate',
    duration: 220,
    actor: 'Alex',
    alex: 'estimate',
    sam: 'priority',
    completed: 2,
  },
  {
    phase: 'set-estimate',
    duration: 420,
    actor: 'Alex',
    alex: 'estimate',
    sam: 'priority',
    completed: 3,
    change: 'estimate',
  },
  { phase: 'hold', duration: 1550, alex: 'estimate', sam: 'priority', completed: 3 },
  { phase: 'reset', duration: 200, alex: 'estimate', sam: 'priority', completed: 3 },
  { phase: 'restart', duration: 200 },
];
const STATIC_FRAME = { phase: 'still', completed: 3 };

const BoardCard = ({ children, className, title }) => (
  <div
    className={cn(
      'flex h-(--card-height) min-w-0 flex-col justify-between gap-1 rounded-xs border border-gray-new-20 bg-gray-new-10 p-2 sm:p-1.5',
      className
    )}
  >
    <span className="text-[clamp(10px,1.8cqw,16px)] leading-tight font-medium text-gray-new-95">
      {title}
    </span>
    {children}
  </div>
);

BoardCard.propTypes = {
  children: PropTypes.node,
  className: PropTypes.string,
  title: PropTypes.string.isRequired,
};

const BoardColumn = ({ children, title, count, color, changed = false }) => (
  <div className="min-w-0 rounded-xs border border-gray-new-15 bg-[#111213] px-1.5 pb-1.5 sm:px-1">
    <div className="flex h-[32px] items-center gap-1.5 px-0.5 whitespace-nowrap sm:gap-1 sm:px-0">
      <span className={cn('size-1.5 shrink-0 rounded-full', color)} />
      <span className="text-[clamp(9px,1.8cqw,14px)] font-medium text-gray-new-80">{title}</span>
      <span
        className={cn(
          'ml-auto font-mono text-[clamp(9px,1.5cqw,12px)] text-gray-new-60 tabular-nums',
          changed && 'text-green-52 motion-safe:animate-realtime-hero-update'
        )}
      >
        {count}
      </span>
    </div>
    <div className="flex flex-col gap-2">{children}</div>
  </div>
);

BoardColumn.propTypes = {
  children: PropTypes.node.isRequired,
  title: PropTypes.string.isRequired,
  count: PropTypes.number.isRequired,
  color: PropTypes.string.isRequired,
  changed: PropTypes.bool,
};

const BoardCursor = ({ name, position, active, clicked, alternate = false }) => {
  const [x, y] = POSITIONS[position];
  return (
    <div
      className={cn(
        'absolute inset-0 z-10 transition-[transform,opacity] duration-[460ms,160ms] ease-[var(--ease-realtime-hero),ease] group-data-[realtime-hero-phase=hold]/hero:opacity-0 group-data-[realtime-hero-phase=reset]/hero:opacity-0 group-data-[realtime-hero-phase=restart]/hero:transition-none motion-reduce:transition-none',
        active ? 'opacity-100' : 'opacity-45'
      )}
      style={{ transform: `translate(${x}, ${y})` }}
      data-board-cursor={name}
      data-active={active}
    >
      {clicked && (
        <span className="absolute -top-2 -left-2 size-4 rounded-full border border-current text-white motion-safe:animate-realtime-hero-click motion-reduce:opacity-0" />
      )}
      <div className={cn('relative', alternate ? 'text-blue-80' : 'text-green-52')}>
        <span
          className="absolute top-0 left-0 size-3.5 bg-current mask-contain mask-no-repeat"
          style={{ maskImage: `url(${cursorIcon.src})` }}
        />
        <span className="absolute top-3 left-3 rounded-xs bg-current px-1.5 py-0.5">
          <span className="block font-mono text-[10px] leading-none font-medium text-black-pure">
            {name}
          </span>
        </span>
      </div>
    </div>
  );
};

BoardCursor.propTypes = {
  name: PropTypes.string.isRequired,
  position: PropTypes.oneOf(Object.keys(POSITIONS)).isRequired,
  active: PropTypes.bool.isRequired,
  clicked: PropTypes.bool.isRequired,
  alternate: PropTypes.bool,
};

const HeroDemo = () => {
  const [step, setStep] = useState(0);
  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)', false);
  const { ref, inView } = useInView({ threshold: 0.2 });
  const frame = reduceMotion ? STATIC_FRAME : TIMELINE[step];
  const { phase, completed = 0, change, actor, alex = 'alexIdle', sam = 'samIdle' } = frame;
  const moved = completed >= 1;
  const highPriority = completed >= 2;
  const estimate = completed >= 3 ? '4h' : '2h';
  const status = moved ? 'Done' : 'In progress';
  const priority = highPriority ? 'High' : 'Normal';
  const dragging = phase === 'drag';
  const pickingUp = phase === 'grab';

  useEffect(() => {
    if (!inView || reduceMotion) return undefined;
    const timeout = window.setTimeout(() => {
      setStep((current) => (current + 1) % TIMELINE.length);
    }, frame.duration);
    return () => window.clearTimeout(timeout);
  }, [inView, reduceMotion, frame]);

  return (
    <div
      className="group/hero pointer-events-none relative isolate grid min-h-100 grid-cols-[minmax(0,1fr)_minmax(36px,0.25fr)_minmax(0,2.4fr)] items-center overflow-hidden bg-[#151617] bg-[repeating-linear-gradient(90deg,rgb(255_255_255_/_1.7%)_0_1px,transparent_1px_4px)] px-[5%] py-10 select-none xl:px-[4%] md:min-h-0 md:grid-cols-1 md:px-4 md:py-5 sm:px-2.5"
      ref={ref}
      role="img"
      aria-label="On a shared launch board, Alex moves a task to Done, Sam sets a task to High priority, and Alex changes an estimate from two to four hours. Each action immediately updates both the app and Lakebase Postgres."
      data-realtime-hero-phase={phase}
      data-component-source="Realtime launch board composition with Neon cursor, background texture, and Functions connector"
    >
      <Image
        className="-z-1 object-cover opacity-[0.18] mix-blend-soft-light"
        src={noiseImage}
        fill
        sizes="100vw"
        alt=""
      />
      <div
        className="border border-dashed border-gray-new-30 bg-[rgb(32_34_35_/_90%)] p-3.5 md:order-3"
        aria-hidden="true"
      >
        <div className="mb-2.5 text-xs text-gray-new-60">Neon</div>
        <div className="border border-gray-new-20 bg-black-pure">
          <div className="border-b border-gray-new-20 px-3 py-2.5 text-sm text-gray-new-95">
            Lakebase Postgres
          </div>
          <dl className="px-3 py-1 font-mono text-[11px] transition-opacity duration-180 ease-realtime-hero group-data-[realtime-hero-phase=reset]/hero:opacity-0 motion-reduce:transition-none">
            {[
              ['status', status, moved],
              ['priority', priority, highPriority],
              ['estimate', estimate, completed >= 3],
            ].map(([field, value, updated]) => (
              <div
                className={cn(
                  'flex items-center justify-between gap-2 border-b border-gray-new-15 py-2 last:border-b-0',
                  change === field && 'motion-safe:animate-realtime-hero-update'
                )}
                data-board-field={field}
                key={field}
              >
                <dt className="text-gray-new-60">{field}</dt>
                <dd className={cn('text-gray-new-80', updated && 'text-green-52')}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div
        className="relative h-2 rotate-180 md:order-2 md:mx-auto md:h-14 md:w-2 md:rotate-0"
        aria-hidden="true"
      >
        <div className="@container relative h-full w-full md:absolute md:top-1/2 md:left-1/2 md:h-2 md:w-14 md:-translate-1/2 md:rotate-90">
          <Image
            className="absolute top-1/2 left-0 h-auto w-full -translate-y-1/2"
            src={arrowImage}
            width={122}
            height={6}
            alt=""
          />
          {change && (
            <span
              className="absolute top-1/2 left-0 size-1.5 -translate-y-1/2 bg-green-52 shadow-[0_0_9px_#34d59a66] motion-safe:animate-realtime-hero-signal motion-reduce:hidden"
              key={change}
            />
          )}
        </div>
      </div>
      <div
        className="min-w-0 overflow-hidden rounded-xs border border-gray-new-20 bg-black-pure md:order-1"
        aria-hidden="true"
      >
        <div className="relative grid h-8 place-items-center border-b border-gray-new-20 bg-gray-new-10 px-3">
          <div className="absolute left-3 flex gap-1.5">
            <span className="size-1.5 rounded-full bg-[#ff5a48]" />
            <span className="size-1.5 rounded-full bg-gray-new-30" />
            <span className="size-1.5 rounded-full bg-green-44" />
          </div>
          <span className="font-mono text-[10px] text-gray-new-70">my-app</span>
        </div>
        <div className="p-4 md:p-2.5">
          <div className="mb-3 text-lg leading-none font-medium tracking-tight text-white md:mb-2 md:text-base">
            Launch board
          </div>
          <div className="transition-opacity duration-180 ease-realtime-hero group-data-[realtime-hero-phase=reset]/hero:opacity-0 motion-reduce:transition-none">
            <div className="@container relative grid grid-cols-3 gap-2 pb-5 [--card-height:72px] [--column-step:calc((100cqw+8px)/3)]">
              <BoardColumn title="To do" count={2} color="bg-gray-new-50">
                <BoardCard title="Review launch copy">
                  <span
                    className={cn(
                      'w-fit shrink-0 rounded-xs px-1 font-mono text-[10px] leading-4 text-gray-new-80 tabular-nums',
                      phase === 'select-estimate' && 'bg-gray-new-20 ring-1 ring-green-44',
                      completed >= 3 && 'bg-green-52/10 text-green-52',
                      change === 'estimate' && 'motion-safe:animate-realtime-hero-update'
                    )}
                  >
                    {estimate}
                  </span>
                </BoardCard>
                <BoardCard title="Update help docs" />
              </BoardColumn>
              <BoardColumn
                title="In progress"
                count={moved ? 1 : 2}
                color="bg-blue-70"
                changed={change === 'status'}
              >
                <BoardCard title="Fix signup error">
                  <span
                    className={cn(
                      'w-fit shrink-0 rounded-xs bg-gray-new-15 px-1.5 text-[10px] leading-4 text-gray-new-80',
                      highPriority && 'bg-[#34291c] text-brown-70',
                      change === 'priority' && 'motion-safe:animate-realtime-hero-update'
                    )}
                  >
                    {priority}
                  </span>
                </BoardCard>
                <div className="relative h-(--card-height)">
                  <BoardCard
                    title="QA signup flow"
                    className={cn(
                      'absolute inset-0 z-1 transition-[transform,border-color] duration-[460ms,160ms] ease-[var(--ease-realtime-hero),ease] group-data-[realtime-hero-phase=restart]/hero:transition-none motion-reduce:transition-none',
                      (dragging || moved) && '[transform:translateX(var(--column-step))]',
                      (pickingUp || dragging) && 'z-5 border-green-44 shadow-lg',
                      moved && 'border-green-44/70'
                    )}
                  >
                    <span
                      className={cn(
                        'text-[10px] leading-4 text-gray-new-60',
                        moved && 'text-green-52'
                      )}
                    >
                      {status}
                    </span>
                  </BoardCard>
                </div>
              </BoardColumn>
              <BoardColumn
                title="Done"
                count={moved ? 2 : 1}
                color="bg-green-52"
                changed={change === 'status'}
              >
                <BoardCard title="Publish release notes" />
                <div
                  className={cn(
                    'h-(--card-height) rounded-xs border border-dashed border-transparent',
                    dragging && 'border-green-44/70 bg-green-52/5'
                  )}
                />
              </BoardColumn>
              {!reduceMotion && (
                <>
                  <BoardCursor
                    name="Alex"
                    position={alex}
                    active={actor === 'Alex'}
                    clicked={pickingUp || change === 'estimate'}
                  />
                  <BoardCursor
                    name="Sam"
                    position={sam}
                    active={actor === 'Sam'}
                    clicked={change === 'priority'}
                    alternate
                  />
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HeroDemo;
