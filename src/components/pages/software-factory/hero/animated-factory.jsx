'use client';

import { useReducedMotion } from 'framer-motion';
import PropTypes from 'prop-types';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';

import { cn } from 'utils/cn';

// The scene is drawn at a fixed design size and scaled to the box, so it never reflows.
// It uses the look of the hero diagrams on /lakebase, /functions and /object-storage:
// black boxes with a thin border, a dashed frame, mono labels, small colored tags, and
// one light box for the part the page is about.
// `hiddenX` is the slot behind the orchestrator; cards sit one `pitch` to each side of it.
// The compact stage matches the `sm:aspect-[21/11]` box in illustration.jsx.
const STAGES = {
  wide: {
    width: 1344,
    height: 502,
    frame: { x: 490, y: 68, width: 364, height: 367 },
    orchestrator: { x: 516, y: 148, width: 312 },
    cardCenterY: 251,
    requestWidth: 312,
    pullRequestWidth: 312,
    pullRequestHeight: 204,
    hiddenX: 516,
    pitch: 396,
    cursorX: 204,
  },
  compact: {
    width: 840,
    height: 440,
    frame: { x: 274, y: 36, width: 292, height: 367 },
    orchestrator: { x: 292, y: 116, width: 256 },
    cardCenterY: 219,
    requestWidth: 256,
    pullRequestWidth: 256,
    pullRequestHeight: 204,
    hiddenX: 292,
    pitch: 286,
    cursorX: 70,
  },
};
const COMPACT_QUERY = '(max-width: 639px)';

const CYCLES = [
  {
    sender: 'Ravi',
    request: 'Gateway errors don’t say which model failed',
    build: 'req-45',
    pullRequest: {
      title: 'Copy CORS config on branch',
      number: '#1087',
      added: '+38',
      removed: '−4',
    },
    engineer: 'Alex',
  },
  {
    sender: 'Priya',
    request: 'CORS rules don’t carry over when branching storage',
    build: 'req-46',
    pullRequest: {
      title: 'Auto-add Auth origin on branch',
      number: '#756',
      added: '+16',
      removed: '−5',
    },
    engineer: 'Kai',
  },
  {
    sender: 'Tara',
    request: 'New preview branches break Auth redirects, trusted origins aren’t set',
    build: 'req-44',
    pullRequest: {
      title: 'Add model ID to gateway errors',
      number: '#1198',
      added: '+29',
      removed: '−2',
    },
    engineer: 'Emi',
  },
];
const getCycle = (index) => CYCLES[((index % CYCLES.length) + CYCLES.length) % CYCLES.length];

// One cycle, as steps. Each value is how long the step lasts, in ms.
//  0      the cards move one slot
//  1-4    the orchestrator works through its four stages
//  5      all stages checked
//  6      the badge turns to "done"
//  7      the cursor moves to the button
//  8-11   the name tag types "LGTM"
//  12     the button is pressed
//  13     the pull request is approved
const STEP_DURATIONS = [450, 150, 150, 150, 150, 150, 250, 500, 90, 90, 90, 250, 180, 750];
const LAST_STEP = STEP_DURATIONS.length - 1;
const MOVE_TRANSITION = 'duration-[450ms] ease-[cubic-bezier(0.65,0,0.35,1)]';
const REVIEW = 'LGTM';

const getStages = (build) => [
  'Plan the change',
  'Branch production',
  `Build on ${build}`,
  'Verify with CI',
];

const BOX = 'border border-[#303236] bg-black-pure';
const TAG = 'flex items-center px-1.5 py-1 font-mono leading-none';

const SlackIcon = () => (
  <svg className="size-4 shrink-0" viewBox="0 0 18 18" fill="none">
    <rect x="6.5" y="0.5" width="3.2" height="7.4" rx="1.6" fill="#36C5F0" />
    <rect x="0.5" y="4.7" width="7.4" height="3.2" rx="1.6" fill="#36C5F0" />
    <rect x="10.1" y="0.5" width="3.2" height="5.2" rx="1.6" fill="#2EB67D" />
    <rect x="10.1" y="6.5" width="7.4" height="3.2" rx="1.6" fill="#2EB67D" />
    <rect x="8.3" y="10.1" width="3.2" height="7.4" rx="1.6" fill="#ECB22E" />
    <rect x="12.3" y="10.1" width="5.2" height="3.2" rx="1.6" fill="#ECB22E" />
    <rect x="4.7" y="12.3" width="3.2" height="5.2" rx="1.6" fill="#E01E5A" />
    <rect x="0.5" y="8.3" width="7.4" height="3.2" rx="1.6" fill="#E01E5A" />
  </svg>
);

const PullRequestIcon = () => (
  <svg className="mt-0.5 size-4 shrink-0 text-gray-new-70" viewBox="0 0 18 18" fill="none">
    <circle cx="4.5" cy="3.75" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="4.5" cy="14.25" r="2" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="13.5" cy="14.25" r="2" stroke="currentColor" strokeWidth="1.5" />
    <path
      d="M4.5 5.75v6.5M13.5 12.25V7.5a2.25 2.25 0 0 0-2.25-2.25H9m0 0 1.9-1.9M9 5.25l1.9 1.9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const CheckIcon = ({ className }) => (
  <svg className={className} viewBox="0 0 12 12" fill="none">
    <path
      d="m2.5 6.4 2.3 2.3 4.7-5.2"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

CheckIcon.propTypes = { className: PropTypes.string.isRequired };

const RequestCard = ({ sender, request }) => (
  <div className={cn(BOX, 'px-5 pt-4.5 pb-5')}>
    <div className="flex items-center gap-x-2">
      <SlackIcon />
      <span className="text-lg leading-none tracking-extra-tight text-white">{sender}</span>
    </div>
    <p className="mt-3.5 text-base leading-[1.375] tracking-[-0.025em] text-gray-new-50">
      {request}
    </p>
  </div>
);

RequestCard.propTypes = {
  sender: PropTypes.string.isRequired,
  request: PropTypes.string.isRequired,
};

const PullRequestCard = ({ title, number, added, removed, height, isPressed, isApproved }) => (
  <div className={cn(BOX, 'flex flex-col px-5 pt-4.5 pb-5')} style={{ height }}>
    <div className="flex gap-x-2">
      <PullRequestIcon />
      <span className="line-clamp-2 text-lg leading-tight tracking-extra-tight text-white">
        {title}
      </span>
    </div>
    <div className="mt-3 flex items-center gap-x-1.5 text-sm">
      <span className="font-mono leading-none text-gray-new-50">{number}</span>
      <span className={cn(TAG, 'bg-[#34D59A]/14 text-[#34D59A]')}>{added}</span>
      <span className={cn(TAG, 'bg-[#F99D51]/14 text-[#F99D51]')}>{removed}</span>
      <span
        className={cn(
          TAG,
          'ml-auto transition-colors duration-200',
          isApproved ? 'bg-[#34D59A]/14 text-[#34D59A]' : 'bg-gray-new-15 text-gray-new-60'
        )}
      >
        {isApproved ? 'approved' : 'ready'}
      </span>
    </div>
    <div className="mt-3 flex items-center gap-x-1.5 text-base leading-none text-gray-new-60">
      <CheckIcon className="size-3.5 text-[#34D59A]" />
      CI passing
    </div>
    <div
      className={cn(
        'mt-auto flex h-10 items-center justify-center gap-x-1 border text-base leading-none font-medium tracking-extra-tight transition-[background-color,border-color,color,transform] duration-150',
        isApproved ? 'border-white bg-white text-black-pure' : 'border-[#979797] text-white',
        isPressed && 'scale-[0.97] bg-gray-new-15'
      )}
    >
      {isApproved ? (
        <>
          Approved
          <CheckIcon className="size-3.5" />
        </>
      ) : (
        'Approve'
      )}
    </div>
  </div>
);

PullRequestCard.propTypes = {
  title: PropTypes.string.isRequired,
  number: PropTypes.string.isRequired,
  added: PropTypes.string.isRequired,
  removed: PropTypes.string.isRequired,
  height: PropTypes.number.isRequired,
  isPressed: PropTypes.bool.isRequired,
  isApproved: PropTypes.bool.isRequired,
};

// The one light box in the scene, like the Functions box in the /functions hero.
const Orchestrator = ({ build, isBuilding, checkedCount, activeIndex }) => (
  <div className="relative bg-[#E4F1EB] pt-4.5 pb-5 text-black-pure">
    <div className="flex items-center justify-between px-5">
      <span className="text-xl leading-none font-medium tracking-extra-tight">Orchestrator</span>
      <span
        className={cn(
          TAG,
          'text-xs font-medium transition-colors duration-300',
          isBuilding ? 'bg-[#F99D51]/30 text-[#E86B03]' : 'bg-[#39A57D]/30 text-[#39A57D]'
        )}
      >
        {isBuilding ? 'building' : 'done'}
      </span>
    </div>
    <ul className="mt-3">
      {getStages(build).map((stage, index) => {
        const isChecked = index < checkedCount;
        const isActive = index === activeIndex;

        return (
          <li
            className={cn(
              'flex h-9 items-center gap-x-3 px-5 text-base leading-none tracking-extra-tight transition-colors duration-100',
              isActive && 'bg-black-pure/8',
              isChecked || isActive ? 'text-black-pure' : 'text-black-pure/40'
            )}
            key={stage}
          >
            <span
              className={cn(
                'flex size-4 shrink-0 items-center justify-center border transition-colors duration-100',
                isChecked ? 'border-black-pure bg-black-pure' : 'border-black-pure/40',
                isActive && 'border-black-pure'
              )}
            >
              {isChecked && <CheckIcon className="size-3 text-[#E4F1EB]" />}
              {isActive && <span className="size-1.5 bg-black-pure" />}
            </span>
            {stage}
          </li>
        );
      })}
    </ul>
    <div className="mx-5 mt-3 h-0.5 bg-black-pure/15">
      <div
        className="h-full origin-left bg-black-pure transition-transform duration-200 ease-out"
        style={{ transform: `scaleX(${isBuilding ? (checkedCount + 0.5) / 4.5 : 1})` }}
      />
    </div>
  </div>
);

Orchestrator.propTypes = {
  build: PropTypes.string.isRequired,
  isBuilding: PropTypes.bool.isRequired,
  checkedCount: PropTypes.number.isRequired,
  activeIndex: PropTypes.number.isRequired,
};

const AnimatedFactory = () => {
  const prefersReducedMotion = useReducedMotion();
  const boxRef = useRef(null);
  const [inViewRef, isInView] = useInView({ threshold: 0.2 });
  const [isTabVisible, setIsTabVisible] = useState(true);
  const [layout, setLayout] = useState(null);
  const [{ cycle, step }, setProgress] = useState({ cycle: 0, step: 1 });

  useLayoutEffect(() => {
    const box = boxRef.current;
    const query = window.matchMedia(COMPACT_QUERY);

    const measure = () => {
      const stage = query.matches ? STAGES.compact : STAGES.wide;
      setLayout({ stage, scale: box.clientWidth / stage.width });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    query.addEventListener('change', measure);

    return () => {
      observer.disconnect();
      query.removeEventListener('change', measure);
    };
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setIsTabVisible(document.visibilityState === 'visible');

    onVisibilityChange();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  const isPlaying = !prefersReducedMotion && isInView && isTabVisible;

  useEffect(() => {
    if (!isPlaying) return undefined;

    const timeout = setTimeout(() => {
      setProgress((current) =>
        current.step === LAST_STEP
          ? { cycle: current.cycle + 1, step: 0 }
          : { cycle: current.cycle, step: current.step + 1 }
      );
    }, STEP_DURATIONS[step]);

    return () => clearTimeout(timeout);
  }, [isPlaying, cycle, step]);

  // Reduced motion shows the end of the last cycle: every stage checked, pull request approved.
  const shownCycle = prefersReducedMotion ? CYCLES.length - 1 : cycle;
  const shownStep = prefersReducedMotion ? LAST_STEP : step;
  const isMoving = shownStep === 0;
  // While the belt moves, the orchestrator and the cursor still show the previous request.
  const settledCycle = isMoving ? shownCycle - 1 : shownCycle;
  const isBuilding = shownStep >= 1 && shownStep <= 5;
  const checkedCount = isBuilding ? shownStep - 1 : 4;
  const activeIndex = shownStep >= 1 && shownStep <= 4 ? shownStep - 1 : -1;
  const isAtButton = shownStep >= 7 || isMoving;
  const typedCount = Math.min(Math.max(shownStep - 7, 0), REVIEW.length);
  const { engineer } = getCycle(settledCycle);

  const stage = layout?.stage;
  const pullRequestX = stage ? stage.hiddenX + stage.pitch : 0;
  const pullRequestBottom = stage ? stage.cardCenterY + stage.pullRequestHeight / 2 : 0;
  const cursorX = stage ? pullRequestX + stage.cursorX : 0;
  // The button is 40px tall and sits 20px above the bottom of the card.
  const cursorY = isAtButton ? pullRequestBottom - 33 : pullRequestBottom + 17;
  // A card waiting to enter, or one that has left, sits just outside the scene.
  const getSlotX = (slot, width) => {
    if (slot < -1) return -width;
    if (slot > 1) return stage.width;
    return stage.hiddenX + slot * stage.pitch;
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 select-none"
      ref={(node) => {
        boxRef.current = node;
        inViewRef(node);
      }}
      aria-hidden
    >
      {stage && (
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{
            width: stage.width,
            height: stage.height,
            transform: `scale(${layout.scale})`,
          }}
        >
          {/* Fine vertical lines, as in the other hero diagrams */}
          <div className="absolute inset-0 bg-[repeating-linear-gradient(to_right,rgba(255,255,255,0.03)_0,rgba(255,255,255,0.03)_1px,transparent_1px,transparent_4px)]" />

          {/* The factory: a dashed frame around the orchestrator */}
          <div
            className="absolute border border-dashed border-[#61646B] bg-gray-new-15/50"
            style={{
              left: stage.frame.x,
              top: stage.frame.y,
              width: stage.frame.width,
              height: stage.frame.height,
            }}
          >
            <span className="absolute top-5 left-5.5 text-base leading-none tracking-[-0.04em] text-gray-new-60">
              Software factory
            </span>
          </div>

          {/* Cards. Each keeps its key from slot to slot, so it slides. */}
          {[shownCycle - 1, shownCycle, shownCycle + 1].map((index) => {
            const { sender, request } = getCycle(index);
            const slot = shownCycle - index - 1;

            return (
              <div
                className={cn('absolute left-0 transition-transform', MOVE_TRANSITION)}
                style={{
                  top: stage.cardCenterY,
                  width: stage.requestWidth,
                  transform: `translate(${getSlotX(slot, stage.requestWidth)}px, -50%)`,
                }}
                key={`request-${index}`}
              >
                <RequestCard sender={sender} request={request} />
              </div>
            );
          })}
          {[shownCycle - 1, shownCycle, shownCycle + 1].map((index) => {
            const slot = shownCycle - index + 1;

            return (
              <div
                className={cn('absolute left-0 transition-transform', MOVE_TRANSITION)}
                style={{
                  top: stage.cardCenterY,
                  width: stage.pullRequestWidth,
                  transform: `translate(${getSlotX(slot, stage.pullRequestWidth)}px, -50%)`,
                }}
                key={`pull-request-${index}`}
              >
                <PullRequestCard
                  {...getCycle(index).pullRequest}
                  height={stage.pullRequestHeight}
                  isPressed={index === shownCycle && shownStep === 12}
                  isApproved={index < shownCycle || (index === shownCycle && shownStep >= 13)}
                />
              </div>
            );
          })}

          <div
            className="absolute"
            style={{
              top: stage.orchestrator.y,
              left: stage.orchestrator.x,
              width: stage.orchestrator.width,
            }}
          >
            <Orchestrator
              build={getCycle(settledCycle).build}
              isBuilding={isBuilding}
              checkedCount={checkedCount}
              activeIndex={activeIndex}
            />
          </div>

          {/* Engineer's cursor and name tag */}
          <div
            className={cn(
              'absolute top-0 left-0',
              isMoving ? 'opacity-0 duration-150' : 'opacity-100 duration-200',
              // The move to the button is the only one that glides. Back at the start of a
              // cycle the cursor fades in at its resting spot.
              shownStep >= 7
                ? 'transition-[transform,opacity] duration-[450ms] ease-[cubic-bezier(0.33,1,0.68,1)]'
                : 'transition-opacity'
            )}
            style={{ transform: `translate(${cursorX}px, ${cursorY}px)` }}
          >
            <svg className="size-[18px]" viewBox="0 0 24 24" fill="none">
              <path
                d="M4 2.5 9.2 20l2.9-6.6 6.9-2.2L4 2.5Z"
                fill="#34D59A"
                stroke="#0C0D0D"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span className="absolute top-5 left-5 flex h-6 items-center bg-[#34D59A] px-2 font-mono text-sm leading-none font-medium whitespace-nowrap text-[#0C0D0D]">
              {typedCount === 0 && !isMoving ? (
                <>{engineer}&nbsp;· engineer</>
              ) : (
                <>
                  {isMoving ? REVIEW : REVIEW.slice(0, typedCount)}
                  {!isMoving && typedCount < REVIEW.length && (
                    <span className="ml-px opacity-60">|</span>
                  )}
                </>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnimatedFactory;
