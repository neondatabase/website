'use client';

import clsx from 'clsx';
import { cancelFrame, frame, motion, useMotionValue, useTransform } from 'framer-motion';
import PropTypes from 'prop-types';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useInView } from 'react-intersection-observer';

import usePrefersReducedMotion from 'hooks/use-prefers-reduced-motion';

import { presence, RESET } from './timeline';

const TimelineContext = createContext(null);

/**
 * Runs one looping clock for an illustration. It pauses off screen, and visitors who prefer
 * reduced motion see the frame at `stillTime`. `reset` is how long the final frame fades out.
 */
export const Timeline = ({ duration, reset = RESET, stillTime = duration, children }) => {
  const [ref, isInView] = useInView({ threshold: 0.2 });
  const shouldReduceMotion = usePrefersReducedMotion();
  const [isReady, setIsReady] = useState(false);
  const clock = useMotionValue(0);
  const time = useTransform(clock, (value) => (value < duration + reset ? value : 0));
  const opacity = useTransform(clock, (value) =>
    value < duration + reset
      ? 1 - Math.max(0, value - duration) / reset
      : (value - duration - reset) / reset
  );

  useEffect(() => {
    if (shouldReduceMotion === null) return undefined;

    clock.set(shouldReduceMotion ? stillTime : 0);

    // Keep the opening frame out of view until Motion has drawn the still frame.
    const showScene = () => setIsReady(true);
    frame.postRender(showScene);
    return () => cancelFrame(showScene);
  }, [clock, shouldReduceMotion, stillTime]);

  useEffect(() => {
    if (!isInView || shouldReduceMotion !== false) return undefined;

    const cycle = duration + reset * 2;
    const tick = ({ delta }) => {
      // A long frame, for example after the tab was in the background, must not skip a step.
      const next = clock.get() + Math.min(delta, 100) / 1000;
      clock.set(next < cycle ? next : next - cycle);
    };

    frame.update(tick, true);
    return () => cancelFrame(tick);
  }, [clock, duration, isInView, reset, shouldReduceMotion]);

  const value = useMemo(() => ({ clock, time, opacity }), [clock, time, opacity]);

  return (
    <TimelineContext.Provider value={value}>
      <div
        className={clsx(
          'absolute inset-0',
          !isReady && 'motion-reduce:[@media(scripting:enabled)]:invisible'
        )}
        ref={ref}
        aria-hidden="true"
      >
        {children}
      </div>
    </TimelineContext.Provider>
  );
};

Timeline.propTypes = {
  duration: PropTypes.number.isRequired,
  reset: PropTypes.number,
  stillTime: PropTypes.number,
  children: PropTypes.node.isRequired,
};

/** Seconds from the start of the loop, as a motion value. */
export const useTime = () => useContext(TimelineContext).time;

/** Fades out and back in when the loop starts again, as a motion value. */
export const useLoopOpacity = () => useContext(TimelineContext).opacity;

/** A motion value derived from the current time. */
export const useTimed = (getValue) => useTransform(useTime(), getValue);

/** Everything inside fades out and back in when the loop starts again. */
export const LoopGroup = ({ children }) => {
  const { opacity } = useContext(TimelineContext);

  return <motion.g style={{ opacity }}>{children}</motion.g>;
};

LoopGroup.propTypes = {
  children: PropTypes.node.isRequired,
};

/** Shows its content between two moments. */
export const Appear = ({ from, to, fade, children }) => {
  const opacity = useTimed((time) => presence(time, from, to, fade));

  return <motion.g style={{ opacity }}>{children}</motion.g>;
};

Appear.propTypes = {
  from: PropTypes.number.isRequired,
  to: PropTypes.number,
  fade: PropTypes.number,
  children: PropTypes.node.isRequired,
};
