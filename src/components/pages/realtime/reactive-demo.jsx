'use client';

import { useReducedMotion } from 'framer-motion';
import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useState } from 'react';
import { useInView } from 'react-intersection-observer';

import { cn } from 'utils/cn';

import DemoCursor from './demo-cursor';
import avatarAlex from './images/avatar-alex.png';

// "Your app becomes reactive", from the Neon Website 3.5 Figma frames R01–R09.
// Sizes are Figma pixels expressed as container-query widths: the workspace
// screen is drawn on a 656 px wide frame, the requests screen on a 416 px one.

const VISUAL_CLASSES =
  'pointer-events-none relative @container w-full overflow-hidden bg-[#131415] select-none';
const BOARD_CLASSES = 'absolute inset-[8%] flex flex-col border border-[#242628] bg-[#0c0d0d]';
// Empty state and request card: opacity, blur and a small rise. With reduced
// motion they only fade.
const SWAP_CLASSES = 'transition-[opacity,filter,translate,scale] motion-reduce:blur-[0px]';

// Alex asks for access on the left; the admin approves it on the right.
// Both cursors stay on screen. The request reaches the admin instantly and the
// approval comes back the same way; at the end the handled request leaves the
// admin's list and the workspace asks for access again.
const TIMELINE = [
  { phase: 'snapshot', duration: 1200 },
  { phase: 'user-aim', duration: 1100 },
  { phase: 'request-send', duration: 750 },
  { phase: 'request-received', duration: 1400 },
  { phase: 'admin-aim', duration: 1100 },
  { phase: 'approval-send', duration: 750 },
  { phase: 'approval-received', duration: 1600 },
  { phase: 'hold', duration: 1300 },
  { phase: 'reset', duration: 900 },
];
const PHASES = TIMELINE.map(({ phase }) => phase);
const after = (phase, current) => PHASES.indexOf(current) >= PHASES.indexOf(phase);

// Cursor tip spots, as a share of each screen. Aim spots are the Figma cursor
// placements (R02 and R05); rest spots keep the cursors clear of the controls.
// Each move has its own [duration, delay] in seconds: both cursors head back
// to where they started right after their click.
const CURSORS = {
  Alex: {
    color: '#34d59a',
    spots: { rest: ['72%', '79%'], aim: ['58.8%', '65.3%'] },
    moves: { rest: [0.9, 0.1], aim: [0.9, 0] },
    // While waiting at rest, each cursor drifts slightly.
    wander: { x: [0, 5, 2, -3, 0], y: [0, -3, 3, 1, 0], duration: 6 },
  },
  Admin: {
    color: '#ade0eb',
    spots: { rest: ['66%', '84%'], aim: ['80%', '55.5%'] },
    moves: { rest: [0.9, 0.1], aim: [0.9, 0] },
    wander: { x: [0, 5, 2, -3, 0], y: [0, -3, 3, 1, 0], duration: 6 },
  },
};
// Strong ease-out: swaps and arrivals.
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';

const Corners = ({ size }) =>
  [
    'top-0 left-0 border-t border-l',
    'top-0 right-0 border-t border-r',
    'bottom-0 left-0 border-b border-l',
    'right-0 bottom-0 border-r border-b',
  ].map((position) => (
    <span
      className={cn('absolute -m-px border-[#e4e5e7]', position)}
      style={{ width: size, height: size }}
      key={position}
    />
  ));

Corners.propTypes = {
  size: PropTypes.string.isRequired,
};

// The green outline that marks a new arrival (Figma "app change outline"): it
// shows briefly and fades out in place.
const ChangeOutline = ({ visible }) => (
  <span
    className={cn(
      'pointer-events-none absolute -inset-[3px] border border-[#34d59a] opacity-0 drop-shadow-[0_0_4px_rgba(52,213,154,0.6)]',
      visible && 'animate-realtime-reactive-flash'
    )}
  />
);

ChangeOutline.propTypes = {
  visible: PropTypes.bool.isRequired,
};

// Cross-fades one state into the next in place: the old one blurs out fast,
// the new one sharpens in on a strong ease-out. Icons also scale from 90 %.
// With reduced motion only the opacity changes.
const Swap = ({ active, states, className, icon = false }) => (
  <span className={cn('grid place-items-center', className)}>
    {Object.entries(states).map(([key, content]) => (
      <span
        className={cn(
          'transition-[opacity,filter,scale] [grid-area:1/1] motion-reduce:scale-100 motion-reduce:blur-[0px]',
          key === active
            ? 'scale-100 opacity-100 blur-[0px] duration-200'
            : cn('opacity-0 blur-[2px] duration-150', icon && 'scale-90')
        )}
        style={{ transitionTimingFunction: EASE_OUT }}
        aria-hidden={key !== active}
        key={key}
      >
        {content}
      </span>
    ))}
  </span>
);

Swap.propTypes = {
  active: PropTypes.string.isRequired,
  states: PropTypes.objectOf(PropTypes.node).isRequired,
  className: PropTypes.string,
  icon: PropTypes.bool,
};

// Each screen's cursor stays on it, resting and drifting until it aims.
const ScreenCursor = ({ name, spot, clicking, reducedMotion }) => {
  const { color, spots, moves, wander } = CURSORS[name];
  const [x, y] = spots[spot];
  return (
    <DemoCursor
      name={name}
      color={color}
      x={x}
      y={y}
      move={moves[spot]}
      wander={wander}
      drifting={spot === 'rest'}
      clicking={clicking}
      reducedMotion={reducedMotion}
    />
  );
};

ScreenCursor.propTypes = {
  name: PropTypes.oneOf(Object.keys(CURSORS)).isRequired,
  spot: PropTypes.oneOf(['rest', 'aim']).isRequired,
  clicking: PropTypes.bool.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
};

const LockIcon = () => (
  <svg className="size-full" viewBox="0 0 28 28" fill="none" stroke="#94979e" strokeWidth="1.5">
    <rect x="6" y="12.5" width="16" height="11" rx="1.5" />
    <path d="M9.5 12.5V9a4.5 4.5 0 0 1 9 0v3.5M14 16.5v2.5" strokeLinecap="round" />
    <circle cx="14" cy="16.6" r="1" fill="#94979e" stroke="none" />
  </svg>
);

const GrantedIcon = () => (
  <svg className="size-full" viewBox="0 0 28 28" fill="none">
    <circle cx="14" cy="14" r="13" fill="#34d59a" />
    <path
      d="m8.5 14.2 3.6 3.6 7.4-7.6"
      stroke="#0c0d0d"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const ApprovedIcon = () => (
  <svg className="size-full" viewBox="0 0 12 12" fill="none">
    <circle cx="6" cy="6" r="6" fill="#34d59a" />
    <path
      d="m3.6 6.1 1.6 1.6 3.2-3.3"
      stroke="#0c0d0d"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

// Workspace screen: 656 × 413 frame; 1 px = 0.1524cqw.
const UserScreen = ({ phase, reducedMotion }) => {
  const requested = after('request-send', phase) && phase !== 'reset';
  const granted = after('approval-received', phase) && phase !== 'reset';
  let buttonState = 'request';
  if (granted) buttonState = 'open';
  else if (requested) buttonState = 'sent';
  const muted = requested && !granted;

  return (
    <div
      className={cn(VISUAL_CLASSES, 'aspect-[656/413] md:order-2 md:mt-8')}
      data-realtime-visual="local-writes"
      data-requested={requested}
      data-granted={granted}
      role="img"
      aria-label="Alex's screen. Request access changes immediately to Request sent. After the admin approves, Access granted appears automatically."
    >
      <div className={BOARD_CLASSES} aria-hidden="true">
        <Corners size="max(8px, 1.524cqw)" />
        <div className="flex h-[6.71cqw] min-h-9 shrink-0 items-center border-b border-[#242628] px-[3.05cqw] text-[clamp(12px,2.44cqw,16px)] leading-[1.25] tracking-[-0.025em] text-[#fafafa]">
          Workspace
        </div>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center">
          <Swap
            className="size-[max(20px,4.27cqw)] *:size-full"
            active={granted ? 'granted' : 'locked'}
            states={{ locked: <LockIcon />, granted: <GrantedIcon /> }}
            icon
          />
          <Swap
            className="mt-[2.44cqw] text-[clamp(14px,3.05cqw,20px)] leading-[1.2] tracking-[-0.025em] whitespace-nowrap text-[#fafafa]"
            active={granted ? 'granted' : 'locked'}
            states={{ locked: 'Access required', granted: 'Access granted' }}
          />
          <span
            className={cn(
              'relative mt-[3.23cqw] flex h-[max(30px,5.82cqw)] w-[max(140px,30.49cqw)] items-center justify-center border text-[clamp(12px,2.13cqw,14px)] leading-[1.2] tracking-[-0.025em] transition-colors duration-200 motion-reduce:transition-none',
              muted
                ? 'border-[#303236] bg-[#18191b] text-[#94979e]'
                : 'border-white bg-white font-medium text-[#131415]',
              phase === 'request-send' &&
                'animate-realtime-reactive-press motion-reduce:animate-none'
            )}
          >
            <Swap
              className="whitespace-nowrap"
              active={buttonState}
              states={{ request: 'Request access', sent: 'Request sent', open: 'Open workspace' }}
            />
          </span>
        </div>
      </div>
      <ScreenCursor
        name="Alex"
        spot={!reducedMotion && (phase === 'user-aim' || phase === 'request-send') ? 'aim' : 'rest'}
        clicking={phase === 'request-send'}
        reducedMotion={reducedMotion}
      />
    </div>
  );
};

UserScreen.propTypes = {
  phase: PropTypes.string.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
};

// Requests screen: 416 × 275 frame; 1 px = 0.2404cqw.
const AdminScreen = ({ phase, reducedMotion }) => {
  const requested = after('request-received', phase) && phase !== 'reset';
  const approved = after('approval-send', phase);

  return (
    <div
      className={cn(VISUAL_CLASSES, 'aspect-[416/275]')}
      data-realtime-visual="live-reads"
      data-requested={requested}
      data-approved={approved}
      role="img"
      aria-label="Admin screen. Alex's access request appears automatically. The admin approves it, and the handled request then leaves the list."
    >
      <div className={BOARD_CLASSES} aria-hidden="true">
        <Corners size="max(8px, 2.404cqw)" />
        <div className="flex h-[10.46cqw] min-h-9 shrink-0 items-center border-b border-[#242628] px-[4.81cqw] text-[clamp(12px,3.85cqw,16px)] leading-[1.25] tracking-[-0.025em] text-[#fafafa]">
          Access requests
        </div>
        <div className="relative grid min-h-0 flex-1 place-items-center px-[5.24cqw]">
          {/* The empty state blurs out fast as the request arrives; the card
              rises in a little slower and leaves faster than it came. */}
          <span
            className={cn(
              'text-[clamp(11px,3.125cqw,13px)] leading-[1.25] tracking-[-0.025em] text-[#94979e] [grid-area:1/1]',
              SWAP_CLASSES,
              requested
                ? 'opacity-0 blur-[2px] duration-150'
                : 'opacity-100 blur-[0px] duration-250'
            )}
            style={{ transitionTimingFunction: EASE_OUT }}
          >
            No pending requests
          </span>
          <div
            className={cn(
              'relative flex h-[26.44cqw] w-full items-center justify-between border border-[#303236] bg-[#101212] px-[3.25cqw] [grid-area:1/1]',
              SWAP_CLASSES,
              'motion-reduce:translate-y-0 motion-reduce:scale-100',
              requested
                ? 'translate-y-0 scale-100 opacity-100 blur-[0px] duration-250'
                : 'translate-y-1.5 scale-98 opacity-0 blur-[2px] duration-180'
            )}
            style={{ transitionTimingFunction: EASE_OUT }}
          >
            <div className="flex min-w-0 items-center gap-[2.88cqw]">
              <Image
                className="size-[9.13cqw] min-w-7 object-cover"
                src={avatarAlex}
                width={38}
                height={38}
                alt=""
              />
              <div className="flex min-w-0 flex-col gap-0.5 tracking-[-0.025em]">
                <span className="text-[clamp(11px,3.125cqw,13px)] leading-[1.23] text-[#fafafa]">
                  Alex
                </span>
                <span className="text-[clamp(9px,2.644cqw,11px)] leading-[1.27] whitespace-nowrap text-[#94979e]">
                  Workspace access
                </span>
              </div>
            </div>
            <span
              className={cn(
                'relative flex h-[8.56cqw] w-[24.52cqw] min-w-17 shrink-0 items-center justify-center gap-[1.44cqw] border text-[clamp(10px,2.885cqw,12px)] leading-[1.2] font-medium tracking-[-0.025em] transition-colors duration-200 motion-reduce:transition-none',
                approved
                  ? 'border-[rgba(52,213,154,0.5)] bg-[rgba(52,213,154,0.07)] text-[#34d59a]'
                  : 'border-white bg-white text-[#131415]',
                phase === 'approval-send' &&
                  'animate-realtime-reactive-press motion-reduce:animate-none'
              )}
            >
              <Swap
                active={approved ? 'approved' : 'approve'}
                states={{
                  approve: 'Approve',
                  approved: (
                    <span className="flex items-center gap-[1.44cqw]">
                      <span className="size-[2.885cqw] min-w-2.5">
                        <ApprovedIcon />
                      </span>
                      Approved
                    </span>
                  ),
                }}
              />
            </span>
            <ChangeOutline visible={phase === 'request-received'} />
          </div>
        </div>
      </div>
      <ScreenCursor
        name="Admin"
        spot={
          !reducedMotion && (phase === 'admin-aim' || phase === 'approval-send') ? 'aim' : 'rest'
        }
        clicking={phase === 'approval-send'}
        reducedMotion={reducedMotion}
      />
    </div>
  );
};

AdminScreen.propTypes = {
  phase: PropTypes.string.isRequired,
  reducedMotion: PropTypes.bool.isRequired,
};

// The connector between the screens: a gray line at rest. On each sync a
// green packet runs toward the screen that updates. Its tail is anchored on
// the packet and grows with the distance travelled (same easing as the move),
// so it always spans the part of the line already crossed and never runs past
// the line's start. It is 1 px, as thick as the gray line and on its axis; the
// glow is a drop shadow of the tail, so it follows the tail's shape.
const TRAILS = {
  forward: {
    horizontal:
      'top-[2.5px] right-full h-px w-[calc(100cqw-6px)] origin-right animate-realtime-signal-trail bg-[linear-gradient(to_right,rgba(52,213,154,0),rgba(52,213,154,0.35)_60%,#34d59a)]',
    vertical:
      'bottom-full left-[2.5px] h-[26px] w-px origin-bottom animate-realtime-signal-trail-y bg-[linear-gradient(to_bottom,rgba(52,213,154,0),rgba(52,213,154,0.35)_60%,#34d59a)]',
  },
  back: {
    horizontal:
      'top-[2.5px] left-full h-px w-[calc(100cqw-6px)] origin-left animate-realtime-signal-trail bg-[linear-gradient(to_left,rgba(52,213,154,0),rgba(52,213,154,0.35)_60%,#34d59a)]',
    vertical:
      'top-full left-[2.5px] h-[26px] w-px origin-top animate-realtime-signal-trail-y bg-[linear-gradient(to_top,rgba(52,213,154,0),rgba(52,213,154,0.35)_60%,#34d59a)]',
  },
};

const Sync = ({ phase, vertical = false, reducedMotion }) => {
  const sending = phase === 'request-send' || phase === 'approval-send';
  // With reduced motion the screens still update, but nothing travels.
  if (!sending || reducedMotion) return null;
  const forward = phase === 'request-send';

  return (
    <span
      className={cn(
        'absolute size-1.5 will-change-transform motion-reduce:animate-none',
        vertical ? 'top-0 -left-[2.5px]' : '-top-[2.5px] left-0',
        {
          'animate-realtime-access-signal': !vertical && forward,
          'animate-realtime-access-signal-back': !vertical && !forward,
          'animate-realtime-access-signal-mobile': vertical && forward,
          'animate-realtime-access-signal-mobile-back': vertical && !forward,
        }
      )}
      key={phase}
    >
      <span
        className={cn(
          'absolute drop-shadow-[0_0_5px_rgba(52,213,154,0.7)] motion-reduce:animate-none',
          TRAILS[forward ? 'forward' : 'back'][vertical ? 'vertical' : 'horizontal']
        )}
      />
      {/* The packet grows in as it sets off and shrinks away as it arrives. */}
      <span className="absolute inset-0 animate-realtime-signal-scale bg-[#34d59a] shadow-[0_0_10px_rgba(52,213,154,0.9)] motion-reduce:animate-none" />
    </span>
  );
};

Sync.propTypes = {
  phase: PropTypes.string.isRequired,
  vertical: PropTypes.bool,
  reducedMotion: PropTypes.bool.isRequired,
};

const ReactiveDemo = ({ items }) => {
  const [step, setStep] = useState(0);
  const shouldReduceMotion = useReducedMotion();
  const { ref, inView } = useInView({ threshold: 0.2 });
  const frame = TIMELINE[step % TIMELINE.length];
  // With reduced motion the story still plays, gentler: the screens cross-fade
  // between states while the cursors stay still and no signal travels.
  const { phase } = frame;
  const isPlaying = inView;
  const reducedMotion = !!shouldReduceMotion;

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timeout = window.setTimeout(() => {
      setStep((current) => (current + 1) % TIMELINE.length);
    }, frame.duration);
    return () => window.clearTimeout(timeout);
  }, [step, isPlaying, frame.duration]);

  return (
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
          <UserScreen phase={phase} reducedMotion={reducedMotion} />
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
            <AdminScreen phase={phase} reducedMotion={reducedMotion} />
            {/* Phones: the screens stack, so the connector runs vertically. */}
            <div
              className="absolute -top-10 left-1/2 hidden h-8 w-px bg-[#4d4f56] md:block"
              aria-hidden="true"
            >
              <Sync phase={phase} reducedMotion={reducedMotion} vertical />
            </div>
          </div>
        </div>
        {/* Desktop: a plain line between the two windows, 8 px clear of each
              (from 615.6 to 693.3 of 1088), 292.8 px down the 413 px workspace
              screen (120 px above the bottom). */}
        <div
          className="@container pointer-events-none absolute bottom-[11.05cqw] left-[56.58%] z-10 h-px w-[7.14%] bg-[#4d4f56] md:hidden"
          aria-hidden="true"
        >
          <Sync phase={phase} reducedMotion={reducedMotion} />
        </div>
      </div>
    </div>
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
