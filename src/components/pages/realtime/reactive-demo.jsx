'use client';

import { LazyMotion, domAnimation, m, useReducedMotion } from 'framer-motion';
import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { useInView } from 'react-intersection-observer';

import CheckIcon from 'icons/check.inline.svg';
import LockIcon from 'icons/features-icon/lock.inline.svg';
import cursorIcon from 'icons/lakebase/dynamic-databases/backend.svg';
import { cn } from 'utils/cn';

const VISUAL_CLASSES =
  'pointer-events-none relative @container w-full overflow-hidden bg-[#111213] select-none md:aspect-auto md:h-75';
const BOARD_CLASSES =
  'absolute inset-[8%] flex flex-col border border-gray-new-20 bg-[#0c0d0d] transition-opacity duration-350 ease-[ease] group-data-[realtime-phase=reset]/reactive:opacity-[0.15] motion-reduce:transition-none';
const BOARD_HEADER_CLASSES =
  'border-b border-gray-new-20 px-[3.6cqw] py-[3cqw] text-[clamp(13px,2.74cqw,18px)] leading-[1.35] tracking-tight text-[#e4f1eb]';
const AVATAR_CLASSES =
  'flex size-9.5 shrink-0 items-center justify-center border border-gray-new-30 bg-gray-new-15 text-[16px] text-gray-new-80 [@container_(max-width:360px)]:size-6.5 [@container_(max-width:360px)]:text-[14px]';
const REQUEST_NAME_CLASSES = 'text-[clamp(13px,2.74cqw,18px)] leading-[1.3] text-[#e4f1eb]';
const REQUEST_ROW_CLASSES =
  'flex min-w-0 items-center gap-3 [grid-area:1/1] transition-[opacity,transform] duration-180 ease-[ease] motion-reduce:transition-none';
const ACTION_CLASSES =
  'relative flex items-center justify-center gap-1.5 border border-green-44 bg-[rgb(52_213_154_/_8%)] px-3.5 py-2.25 [line-height:1.3] whitespace-nowrap text-[#b6e8d4]';

// The user sees their request immediately. The admin receives it 200ms later.
// Approval follows the reverse path; reading time comes after each update.
const TIMELINE = [
  { phase: 'snapshot', duration: 1400 },
  { phase: 'user-aim', duration: 1400 },
  { phase: 'request-send', duration: 200 },
  { phase: 'request-received', duration: 1600 },
  { phase: 'admin-aim', duration: 1400 },
  { phase: 'approval-send', duration: 200 },
  { phase: 'approval-received', duration: 1800 },
  { phase: 'hold', duration: 1600 },
  { phase: 'reset', duration: 400 },
];

const DemoCursor = ({ actor, aiming, clicking, reducedMotion }) => (
  <m.div
    className="absolute top-[65%] left-[45%] z-2 size-5 origin-top-left"
    animate={{
      opacity: aiming || clicking ? 1 : 0,
      x: aiming ? [42, 0, 0] : 0,
      y: aiming ? [-52, 0, 0] : 0,
      scale: clicking ? [1, 0.85, 1] : 1,
    }}
    transition={{
      duration: reducedMotion ? 0 : aiming ? 1.1 : 0.15,
      times: aiming ? [0, 0.8, 1] : undefined,
      ease: 'easeInOut',
    }}
  >
    <Image src={cursorIcon} width={20} height={20} alt="" />
    <span className="absolute top-3.75 left-4 border border-[#3c5149] bg-[#1b2822] px-1.75 py-0.75 font-mono text-xs leading-[18px] whitespace-nowrap text-[#d8eee4]">
      {actor}
    </span>
  </m.div>
);

DemoCursor.propTypes = {
  actor: PropTypes.string.isRequired,
  aiming: PropTypes.bool.isRequired,
  clicking: PropTypes.bool.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
};

const AdminScreen = ({ requested, approved, phase, reducedMotion }) => (
  <div
    className={cn(VISUAL_CLASSES, 'aspect-[416/275]')}
    data-realtime-visual="live-reads"
    data-requested={requested}
    data-approved={approved}
    role="img"
    aria-label="Admin screen. A user's access request appears automatically. The admin approves it."
  >
    <div className={BOARD_CLASSES} aria-hidden="true">
      <div className={BOARD_HEADER_CLASSES}>Access requests</div>
      <div className="flex min-h-0 flex-1 items-center p-[5cqw] [@container_(max-width:360px)]:p-[3cqw]">
        <div
          className="group/request grid min-h-27.5 w-full items-center border border-gray-new-20 bg-[#101212] p-[3cqw] transition-[border-color,background-color] duration-180 ease-[ease] data-[highlight=true]:border-green-44 data-[highlight=true]:bg-[rgb(52_213_154_/_4%)] motion-reduce:transition-none [@container_(max-width:360px)]:min-h-24 [@container_(max-width:360px)]:px-2.5 [@container_(max-width:360px)]:py-2"
          data-highlight={phase === 'request-received'}
          data-requested={requested}
        >
          <div
            className={cn(
              REQUEST_ROW_CLASSES,
              'group-data-[requested=true]/request:[transform:translateY(-3px)] group-data-[requested=true]/request:opacity-0'
            )}
          >
            <span className={cn(AVATAR_CLASSES, 'text-[#777b84]')} data-empty="true">
              –
            </span>
            <span className={REQUEST_NAME_CLASSES}>No pending requests</span>
          </div>
          <div
            className={cn(
              REQUEST_ROW_CLASSES,
              '[transform:translateY(3px)] justify-between opacity-0 group-data-[requested=true]/request:[transform:translateY(0)] group-data-[requested=true]/request:opacity-100 [@container_(max-width:360px)]:gap-2'
            )}
          >
            <div className="flex min-w-0 items-center gap-[2cqw]">
              <span className={AVATAR_CLASSES}>A</span>
              <div className="flex min-w-0 flex-col gap-1.25">
                <span className={REQUEST_NAME_CLASSES}>Alex</span>
                <span className="text-[clamp(11px,2.13cqw,14px)] leading-[1.35] text-gray-new-60">
                  Workspace access
                </span>
              </div>
            </div>
            <div
              className={cn(
                ACTION_CLASSES,
                'min-w-25.5 text-[clamp(12px,2.44cqw,16px)] data-[approved=true]:border-transparent data-[approved=true]:bg-transparent data-[approved=true]:text-green-52 [@container_(max-width:360px)]:min-w-19 [@container_(max-width:360px)]:p-1.5 [@container_(max-width:360px)]:text-[12px]'
              )}
              data-approved={approved}
            >
              {approved ? <CheckIcon className="size-4" /> : null}
              {approved ? 'Approved' : 'Approve'}
              <DemoCursor
                actor="Admin"
                aiming={phase === 'admin-aim'}
                clicking={phase === 'approval-send'}
                reducedMotion={reducedMotion}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
);

AdminScreen.propTypes = {
  requested: PropTypes.bool.isRequired,
  approved: PropTypes.bool.isRequired,
  phase: PropTypes.string.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
};

const UserScreen = ({ requested, granted, phase, reducedMotion }) => (
  <div
    className={cn(VISUAL_CLASSES, 'aspect-[656/413] md:order-2 md:mt-8')}
    data-realtime-visual="local-writes"
    data-requested={requested}
    data-granted={granted}
    role="img"
    aria-label="User screen. Request access changes immediately to Request sent. After the admin approves, Access granted appears automatically."
  >
    <div className={BOARD_CLASSES} aria-hidden="true">
      <div className={BOARD_HEADER_CLASSES}>Workspace</div>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-[3cqw] p-[4cqw]">
        <span
          className="size-7 text-gray-new-60 data-[granted=true]:text-green-52 [&_svg]:size-full"
          data-granted={granted}
        >
          {granted ? <CheckIcon /> : <LockIcon />}
        </span>
        <span
          className="text-[clamp(14px,3.85cqw,16px)] leading-[1.35] text-[#e4f1eb] data-[granted=true]:text-green-52"
          data-granted={granted}
        >
          {granted ? 'Access granted' : 'Access required'}
        </span>
        <div
          className={cn(
            ACTION_CLASSES,
            'min-w-[65%] text-[clamp(12px,3.36cqw,14px)] data-[requested=true]:data-[granted=false]:border-gray-new-20 data-[requested=true]:data-[granted=false]:bg-[#17191a] data-[requested=true]:data-[granted=false]:text-gray-new-60'
          )}
          data-requested={requested}
          data-granted={granted}
        >
          {granted ? 'Open workspace' : requested ? 'Request sent' : 'Request access'}
          <DemoCursor
            actor="User"
            aiming={phase === 'user-aim'}
            clicking={phase === 'request-send'}
            reducedMotion={reducedMotion}
          />
        </div>
      </div>
    </div>
  </div>
);

UserScreen.propTypes = {
  requested: PropTypes.bool.isRequired,
  granted: PropTypes.bool.isRequired,
  phase: PropTypes.string.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
};

const ReactiveDemo = ({ items }) => {
  const [step, setStep] = useState(0);
  const shouldReduceMotion = useReducedMotion();
  const { ref, inView } = useInView({ threshold: 0.2 });
  const frame = TIMELINE[step % TIMELINE.length];
  const phase = shouldReduceMotion ? 'hold' : frame.phase;
  const phaseIndex = TIMELINE.findIndex((item) => item.phase === phase);
  const requestedLocally = phaseIndex >= 2;
  const requestedOnAdmin = phaseIndex >= 3;
  const approvedByAdmin = phaseIndex >= 5;
  const grantedToUser = phaseIndex >= 6;
  const isPlaying = inView && shouldReduceMotion === false;
  const syncing = phase === 'request-send' || phase === 'approval-send';

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timeout = window.setTimeout(() => {
      setStep((current) => (current + 1) % TIMELINE.length);
    }, frame.duration);
    return () => window.clearTimeout(timeout);
  }, [step, isPlaying, frame.duration]);

  return (
    <LazyMotion features={domAnimation}>
      <div className="group/reactive @container" ref={ref} data-realtime-phase={phase}>
        <div className="relative grid grid-cols-[minmax(0,1.577fr)_minmax(0,1fr)] items-end gap-x-4 md:grid-cols-1">
          <div className="flex min-w-0 flex-col gap-8 md:contents">
            <p
              className="text-lg leading-normal tracking-extra-tight text-gray-new-60 max-[359px]:text-sm! md:text-base"
              data-realtime-caption="writes"
            >
              <strong className="font-medium text-white">{items[1].title}.</strong>{' '}
              {items[1].description}
            </p>
            <UserScreen
              requested={requestedLocally}
              granted={grantedToUser}
              phase={phase}
              reducedMotion={!!shouldReduceMotion}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-8 md:contents">
            <p
              className="max-w-[392px] text-lg leading-normal tracking-extra-tight text-gray-new-60 max-[359px]:text-sm! md:order-1 md:mt-3 md:max-w-none md:text-base"
              data-realtime-caption="reads"
            >
              <strong className="font-medium text-white">{items[0].title}.</strong>{' '}
              <span className="xl:hidden">{items[0].description}</span>
              <span className="hidden xl:inline">
                {items[0].compactDescription ?? items[0].description}
              </span>
            </p>
            <div className="relative md:order-3 md:mt-12">
              <AdminScreen
                requested={requestedOnAdmin}
                approved={approvedByAdmin}
                phase={phase}
                reducedMotion={!!shouldReduceMotion}
              />
              <div
                className="absolute -top-10 left-1/2 hidden h-8 w-px bg-gray-new-30 md:block"
                aria-hidden="true"
              >
                {syncing ? (
                  <span className="absolute top-0 -left-0.5 size-1.25 animate-realtime-access-signal-mobile bg-green-52 group-data-[realtime-phase=approval-send]/reactive:[animation-direction:reverse] motion-reduce:animate-none" />
                ) : null}
              </div>
            </div>
          </div>
          <div
            className="@container pointer-events-none absolute bottom-[11cqw] left-[calc(56.3%-9px)] z-10 h-px w-[calc(8%+15px)] bg-gray-new-30 md:hidden"
            aria-hidden="true"
          >
            {syncing ? (
              <span
                className="absolute -top-0.5 left-0 size-1.25 animate-realtime-access-signal bg-green-52 will-change-transform group-data-[realtime-phase=approval-send]/reactive:[animation-direction:reverse] motion-reduce:animate-none"
                key={phase}
              />
            ) : null}
          </div>
        </div>
      </div>
    </LazyMotion>
  );
};

ReactiveDemo.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      compactDescription: PropTypes.string,
    })
  ).isRequired,
};

export default ReactiveDemo;
