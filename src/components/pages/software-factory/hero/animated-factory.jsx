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
// The same scene at every size, like the /lakebase hero: it only scales down.
// `hiddenX` is the slot behind the orchestrator; cards sit one `pitch` to each side of it.
const STAGE = {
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
  cursorX: 69,
};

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
    color: '#6189FE',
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
    color: '#B5AAEA',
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
    color: '#FDC9E5',
  },
];
const getCycle = (index) => CYCLES[((index % CYCLES.length) + CYCLES.length) % CYCLES.length];

// One cycle, as steps. The timing started from the motion designer's reference video
// (60 fps) and has been retimed since. `STEP` names the step each part starts at, and
// `STEP_DURATIONS` is how long each step lasts, in ms.
const STEP = {
  MOVE: 0, // the belt starts moving; the cursor still shows the last review
  NAME: 1, // the name tag switches to the next engineer
  RETURN: 2, // the cursor drops back to its resting spot
  BUILD: 3, // the orchestrator works through its four stages (steps 3-6)
  CHECKED: 7, // all stages checked
  DONE: 8, // the badge turns to "done"
  CLEAR: 9, // the name tag empties, ready to type
  TYPE: 10, // the name tag types "LGTM" (steps 10-13)
  REACH: 14, // the cursor moves to the button
  HOVER: 15, // the button lights up as the cursor arrives
  PRESS: 16, // the cursor and the button shrink a little: the click
  RELEASE: 17, // they spring back
  APPROVED: 18, // the pull request is approved
};
const STEP_DURATIONS = [
  150, 134, 533, 150, 150, 150, 150, 250, 500, 117, 133, 133, 134, 100, 200, 300, 67, 133, 450,
];
const LAST_STEP = STEP_DURATIONS.length - 1;
const STAGE_COUNT = 4;
// The progress bar fills at a steady rate for as long as the orchestrator builds.
const BUILD_MS = 717;
// The belt eases in slowly, moves fast through the middle and settles for a long time.
const MOVE_TRANSITION = 'duration-[1000ms] ease-[cubic-bezier(0.47,0.01,0.08,1)]';
const CURSOR_DOWN_TRANSITION = 'duration-[500ms] ease-[cubic-bezier(0.51,-0.01,0.41,0.98)]';
const CURSOR_UP_TRANSITION = 'duration-[500ms] ease-[cubic-bezier(0.29,0.01,0.2,1)]';
// The click squeezes the cursor towards its tip, fast, and lets go slower.
const PRESS_TRANSITION = 'duration-[67ms] ease-out';
const UNPRESS_TRANSITION = 'duration-[200ms] ease-out';
const PRESS_SCALE = 0.93;
// The click squeezes the Approve button too, with the same timing as the cursor but a
// moment after it, both ways.
const BUTTON_PRESS_SCALE = 0.96;
const BUTTON_PRESS_DELAY_MS = 15;
// How a status badge rolls to its next word ("ready" to "approved", "done" to "building"
// and back), see RollingBadge.
const STATUS_MS = 250;
const STATUS_EASE = 'cubic-bezier(0.38, -0.01, 0.37, 1)';
// The check on the Approved button draws itself, like a trim path, with the same curve.
const CHECK_DRAW_MS = 300;
// When the name tag changes what it says, its box glides to the new width, the color crosses over to the next engineer's, and the new
// text fades in halfway through.
const TAG_MS = 117;
const TAG_TRANSITION = 'duration-[117ms] ease-[cubic-bezier(0.4,0,0.4,1)]';
// The orchestrator's stage rows change color with this curve.
const STAGE_TRANSITION = 'duration-100 ease-[cubic-bezier(0.38,-0.01,0.37,1)]';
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

const CheckIcon = ({ className, isDrawn = false }) => {
  const pathRef = useRef(null);
  const prefersReducedMotion = useReducedMotion();
  // Only the value at the moment the icon appears counts: a check that is already drawn
  // never draws again.
  const [shouldDraw] = useState(isDrawn);

  // With `isDrawn`, the stroke grows along the path as the icon appears: from the tip of the
  // short stroke, down and up the long one. The path's length counts as 1, and the dash
  // starts a little before the path, so the round cap shows no dot at the start.
  useLayoutEffect(() => {
    if (!shouldDraw || prefersReducedMotion) return undefined;

    const animation = pathRef.current.animate(
      { strokeDashoffset: ['1.05', '0'] },
      { duration: CHECK_DRAW_MS, easing: STATUS_EASE }
    );

    return () => animation.cancel();
  }, [shouldDraw, prefersReducedMotion]);

  return (
    <svg className={className} viewBox="0 0 12 12" fill="none">
      <path
        d="m2.5 6.4 2.3 2.3 4.7-5.2"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={shouldDraw ? 1 : undefined}
        strokeDasharray={shouldDraw ? '1 2' : undefined}
        ref={pathRef}
      />
    </svg>
  );
};

CheckIcon.propTypes = { className: PropTypes.string.isRequired, isDrawn: PropTypes.bool };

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

// A status badge that rolls to its next word: the old word slides up and out, the new one
// slides up into place from below, and the badge grows or shrinks to the new word's width
// as its color changes. All the words are stacked in one grid cell, and the badge clips the
// ones not shown, which wait below it.
const RollingBadge = ({ words, index, className }) => {
  const wordRefs = useRef([]);
  const shownIndexRef = useRef(index);
  const [widths, setWidths] = useState(null);

  // The scene is drawn at a fixed design size, so the words' widths never change.
  useLayoutEffect(() => {
    setWidths(wordRefs.current.map((word) => word.offsetWidth));
  }, []);

  // Runs before paint, so the new word never shows in place before it slides in.
  useLayoutEffect(() => {
    const previousIndex = shownIndexRef.current;
    shownIndexRef.current = index;
    if (previousIndex === index) return undefined;

    const options = { duration: STATUS_MS, easing: STATUS_EASE };
    const animations = [
      wordRefs.current[previousIndex].animate({ translate: ['0 0', '0 -100%'] }, options),
      wordRefs.current[index].animate({ translate: ['0 100%', '0 0'] }, options),
    ];

    return () => animations.forEach((animation) => animation.cancel());
  }, [index]);

  return (
    <span
      className={cn('grid overflow-hidden transition-[width,background-color,color]', className)}
      style={{
        width: widths?.[index],
        transitionDuration: `${STATUS_MS}ms`,
        transitionTimingFunction: STATUS_EASE,
      }}
    >
      {words.map((word, wordIndex) => (
        <span
          className={cn(
            TAG,
            'col-start-1 row-start-1 justify-self-start whitespace-nowrap',
            wordIndex !== index && 'translate-y-full'
          )}
          ref={(element) => {
            wordRefs.current[wordIndex] = element;
          }}
          key={word}
        >
          {word}
        </span>
      ))}
    </span>
  );
};

RollingBadge.propTypes = {
  words: PropTypes.arrayOf(PropTypes.string).isRequired,
  index: PropTypes.number.isRequired,
  className: PropTypes.string,
};

const PULL_REQUEST_STATUSES = ['ready', 'approved'];
const BUILD_STATUSES = ['building', 'done'];

const PullRequestCard = ({
  title,
  number,
  added,
  removed,
  height,
  isHovered,
  isPressed,
  isApproved,
}) => {
  // A card that comes in already approved (when the scene first shows) keeps its check as it
  // is; the check draws itself only when the engineer approves the card.
  const [isApprovedOnMount] = useState(isApproved);

  return (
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
        <RollingBadge
          className={cn(
            'ml-auto',
            isApproved ? 'bg-[#34D59A]/14 text-[#34D59A]' : 'bg-gray-new-15 text-gray-new-60'
          )}
          words={PULL_REQUEST_STATUSES}
          index={isApproved ? 1 : 0}
        />
      </div>
      <div className="mt-3 flex items-center gap-x-1.5 text-base leading-none text-gray-new-60">
        <CheckIcon className="size-3.5 text-[#34D59A]" />
        CI passing
      </div>
      <div
        className={cn(
          'mt-auto transition-transform',
          isPressed ? PRESS_TRANSITION : UNPRESS_TRANSITION
        )}
        style={{
          transform: `scale(${isPressed ? BUTTON_PRESS_SCALE : 1})`,
          transitionDelay: `${BUTTON_PRESS_DELAY_MS}ms`,
        }}
      >
        <div
          className={cn(
            'flex h-10 items-center justify-center gap-x-1 border text-base leading-none font-medium tracking-extra-tight transition-[background-color,border-color,color] duration-[150ms] ease-linear',
            isApproved ? 'border-white bg-white text-black-pure' : 'border-[#979797] text-white',
            isHovered && !isApproved && 'border-[#34D59A] bg-[#34D59A]/10'
          )}
        >
          {isApproved ? (
            <>
              Approved
              <CheckIcon className="size-3.5" isDrawn={!isApprovedOnMount} />
            </>
          ) : (
            'Approve'
          )}
        </div>
      </div>
    </div>
  );
};

PullRequestCard.propTypes = {
  title: PropTypes.string.isRequired,
  number: PropTypes.string.isRequired,
  added: PropTypes.string.isRequired,
  removed: PropTypes.string.isRequired,
  height: PropTypes.number.isRequired,
  isHovered: PropTypes.bool.isRequired,
  isPressed: PropTypes.bool.isRequired,
  isApproved: PropTypes.bool.isRequired,
};

// The one light box in the scene, like the Functions box in the /functions hero.
const Orchestrator = ({ build, isBuilding, checkedCount, activeIndex }) => {
  const barRef = useRef(null);

  // The bar is full at rest. When a build starts it runs from empty to full once.
  useEffect(() => {
    if (!isBuilding) return undefined;

    const animation = barRef.current.animate(
      [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
      { duration: BUILD_MS, easing: 'linear' }
    );

    return () => animation.cancel();
  }, [isBuilding]);

  return (
    <div className="relative bg-[#E4F1EB] pt-4.5 pb-5 text-black-pure">
      <div className="flex items-center justify-between px-5">
        <span className="text-xl leading-none font-medium tracking-extra-tight">Orchestrator</span>
        <RollingBadge
          className={cn(
            'text-xs font-medium',
            isBuilding ? 'bg-[#F99D51]/30 text-[#E86B03]' : 'bg-[#39A57D]/30 text-[#39A57D]'
          )}
          words={BUILD_STATUSES}
          index={isBuilding ? 0 : 1}
        />
      </div>
      <ul className="mt-3">
        {getStages(build).map((stage, index) => {
          const isChecked = index < checkedCount;
          const isActive = index === activeIndex;

          return (
            <li
              className={cn(
                'flex h-8 items-center gap-x-3 px-5 text-base leading-none tracking-extra-tight transition-colors',
                STAGE_TRANSITION,
                isActive && 'bg-black-pure/8',
                isChecked || isActive ? 'text-black-pure' : 'text-black-pure/40'
              )}
              key={stage}
            >
              <span
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center border transition-colors',
                  STAGE_TRANSITION,
                  isChecked ? 'border-black-pure bg-black-pure' : 'border-black-pure/40',
                  isActive && 'border-black-pure'
                )}
              >
                {/* A check draws itself when a build ticks its stage off, not when the scene first shows */}
                {isChecked && <CheckIcon className="size-3 text-[#E4F1EB]" isDrawn={isBuilding} />}
                {isActive && <span className="size-1.5 bg-black-pure" />}
              </span>
              {stage}
            </li>
          );
        })}
      </ul>
      <div className="mx-5 mt-3 h-0.5 bg-black-pure/15">
        <div className="h-full origin-left bg-black-pure" ref={barRef} />
      </div>
    </div>
  );
};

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
  const tagTextRef = useRef(null);
  const [tagSize, setTagSize] = useState(null);
  const [layout, setLayout] = useState(null);
  const [{ cycle, step }, setProgress] = useState({ cycle: 0, step: STEP.BUILD });

  useLayoutEffect(() => {
    const box = boxRef.current;

    const measure = () => setLayout({ stage: STAGE, scale: box.clientWidth / STAGE.width });

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);

    return () => observer.disconnect();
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
  // Until the new build starts, the orchestrator still shows the previous request, done.
  const buildCycle = shownStep < STEP.BUILD ? shownCycle - 1 : shownCycle;
  const isBuilding = shownStep >= STEP.BUILD && shownStep < STEP.DONE;
  const checkedCount = isBuilding ? Math.min(shownStep - STEP.BUILD, STAGE_COUNT) : STAGE_COUNT;
  const activeIndex = isBuilding && shownStep < STEP.CHECKED ? shownStep - STEP.BUILD : -1;
  // The belt carries the approved pull request away from under the cursor, which stays at
  // the button for a moment before it drops back.
  const isAtButton = shownStep >= STEP.REACH || shownStep < STEP.RETURN;
  const isReviewing = shownStep >= STEP.CLEAR || shownStep < STEP.NAME;
  const typedCount =
    shownStep < STEP.NAME ? REVIEW.length : Math.min(shownStep - STEP.CLEAR, REVIEW.length);
  const hasCaret = shownStep >= STEP.CLEAR && shownStep < STEP.HOVER;
  const isClicking = shownStep === STEP.PRESS;
  const { engineer } = getCycle(shownCycle);
  // The review at the start of a cycle still belongs to the previous engineer.
  const { color } = getCycle(shownStep < STEP.NAME ? shownCycle - 1 : shownCycle);
  const tagText = isReviewing ? 'review' : engineer;

  useLayoutEffect(() => {
    const text = tagTextRef.current;
    if (!text) return undefined;

    setTagSize({ width: text.offsetWidth, height: text.offsetHeight });
    if (prefersReducedMotion) return undefined;

    const animation = text.animate([{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 1 }], {
      duration: TAG_MS,
      easing: 'linear',
    });

    return () => animation.cancel();
  }, [tagText, layout, prefersReducedMotion]);

  const stage = layout?.stage;
  const pullRequestX = stage ? stage.hiddenX + stage.pitch : 0;
  const pullRequestBottom = stage ? stage.cardCenterY + stage.pullRequestHeight / 2 : 0;
  const cursorX = stage ? pullRequestX + stage.cursorX : 0;
  // `cursorY` is the tip of the cursor. The button is 40px tall and sits 20px above the
  // bottom of the card: the tip stops just inside its bottom edge.
  const cursorY = isAtButton ? pullRequestBottom - 24 : pullRequestBottom + 18;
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
                  isHovered={index === shownCycle && shownStep >= STEP.HOVER}
                  isPressed={index === shownCycle && isClicking}
                  isApproved={
                    index < shownCycle || (index === shownCycle && shownStep >= STEP.APPROVED)
                  }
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
              build={getCycle(buildCycle).build}
              isBuilding={isBuilding}
              checkedCount={checkedCount}
              activeIndex={activeIndex}
            />
          </div>

          {/* Engineer's cursor and name tag */}
          <div
            className={cn(
              'absolute top-0 left-0 transition-transform',
              isAtButton ? CURSOR_UP_TRANSITION : CURSOR_DOWN_TRANSITION
            )}
            style={{ transform: `translate(${cursorX}px, ${cursorY}px)` }}
          >
            {/* A classic arrow with a tail; its tip is at the origin, and the click
                squeezes it towards the tip. The name tag stays as it is. */}
            <svg
              className={cn(
                'absolute -top-[1.5px] -left-[1.5px] h-[30px] w-5 transition-transform',
                isClicking ? PRESS_TRANSITION : UNPRESS_TRANSITION
              )}
              style={{
                transform: `scale(${isClicking ? PRESS_SCALE : 1})`,
                transformOrigin: '1.5px 1.5px',
              }}
              viewBox="0 0 20 30"
              fill="none"
            >
              <path
                d="M1.5 1.5v24l6.7-7 4.5 9.9 2.9-1.3-4.2-9.9h7.4L1.5 1.5Z"
                className={cn('transition-[fill]', TAG_TRANSITION)}
                fill={color}
                stroke="#0C0D0D"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
            <span
              className={cn(
                'absolute top-[31px] left-4 flex items-center overflow-hidden leading-none whitespace-nowrap text-[#0C0D0D] ring-[1.5px] ring-[#0C0D0D] transition-[width,height,background-color]',
                TAG_TRANSITION
              )}
              style={{
                backgroundColor: color,
                width: tagSize?.width,
                height: tagSize?.height,
              }}
            >
              {isReviewing ? (
                <span
                  className="relative flex h-7 shrink-0 items-center px-3 text-sm font-semibold tracking-extra-tight"
                  ref={tagTextRef}
                >
                  {/* The box keeps the width of the whole word while it is typed; the
                        caret sits in the padding after it. */}
                  <span className="invisible">{REVIEW}</span>
                  <span className="absolute inset-y-0 left-3 flex items-center">
                    {REVIEW.slice(0, typedCount)}
                    {hasCaret && <span className="ml-0.5 h-[1.05em] w-px bg-current" />}
                  </span>
                </span>
              ) : (
                <span
                  className="flex h-7 shrink-0 items-center px-3 text-sm tracking-extra-tight"
                  ref={tagTextRef}
                >
                  <span className="font-semibold">{engineer}</span>
                  <span className="font-medium opacity-55">&nbsp;· engineer</span>
                </span>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default AnimatedFactory;
