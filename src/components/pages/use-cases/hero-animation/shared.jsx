'use client';

import { motion, useMotionValueEvent } from 'framer-motion';
import PropTypes from 'prop-types';
import { useRef } from 'react';

import { clamp } from './timeline';
import { Appear, useTime } from './timeline-context';

// Geist Mono at 11px: every character has the same width.
const TAG_CHARACTER_WIDTH = 6.6;
// The previous status is gone before the next one appears.
const TAG_FADE = 0.1;

/** Canvas of the illustration, in pixels of the Figma frame. */
export const Canvas = ({ children }) => (
  <svg
    className="absolute inset-0 size-full font-sans"
    viewBox="0 0 656 544"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    {children}
  </svg>
);

Canvas.propTypes = {
  children: PropTypes.node.isRequired,
};

export const Stripes = () => (
  <span className="absolute inset-0 bg-[url(/images/pages/use-cases/hero/stripes.png)] bg-[length:100%_100%]" />
);

export const Label = ({ size = 16, mono = false, className = '', children, ...props }) => (
  <motion.text
    className={`${mono ? 'font-mono' : ''} ${className}`}
    fontSize={size}
    letterSpacing={mono ? undefined : '-0.02em'}
    {...props}
  >
    {children}
  </motion.text>
);

Label.propTypes = {
  size: PropTypes.number,
  mono: PropTypes.bool,
  className: PropTypes.string,
  children: PropTypes.node,
};

/** Status in the corner of a window. `states` follow each other: `{ label, color, fill, from }`. */
export const Tag = ({ right, y, states }) =>
  states.map(({ label, color, fill = color, from }, index) => {
    const width = Math.ceil(label.length * TAG_CHARACTER_WIDTH + 12);
    const next = states[index + 1];

    return (
      <Appear from={from} to={next && next.from - TAG_FADE} fade={TAG_FADE} key={label}>
        <rect x={right - width} y={y} width={width} height={19} fill={fill} fillOpacity={0.15} />
        <Label x={right - width + 6} y={y + 13} size={11} fill={color} mono>
          {label}
        </Label>
      </Appear>
    );
  });

Tag.propTypes = {
  right: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  states: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      color: PropTypes.string.isRequired,
      fill: PropTypes.string,
      from: PropTypes.number.isRequired,
    })
  ).isRequired,
};

/**
 * Text typed character by character. `prefix` is the number of characters that are there from
 * the first moment. `caretRef` is moved along with the end of the text.
 */
export const TypedText = ({
  text,
  from,
  speed,
  prefix = 0,
  caretRef,
  caretGap = 3,
  x,
  ...props
}) => {
  const textRef = useRef(null);
  const countRef = useRef(0);

  useMotionValueEvent(useTime(), 'change', (time) => {
    const typed = time < from ? 0 : prefix + Math.floor((time - from) / speed) + 1;
    const count = clamp(typed, 0, text.length);
    if (count === countRef.current) return;

    countRef.current = count;
    textRef.current.textContent = text.slice(0, count);
    caretRef?.current?.setAttribute(
      'x',
      count ? x + textRef.current.getComputedTextLength() + caretGap : x
    );
  });

  return <Label x={x} ref={textRef} xmlSpace="preserve" {...props} />;
};

TypedText.propTypes = {
  text: PropTypes.string.isRequired,
  from: PropTypes.number.isRequired,
  speed: PropTypes.number.isRequired,
  prefix: PropTypes.number,
  caretRef: PropTypes.shape({ current: PropTypes.object }),
  caretGap: PropTypes.number,
  x: PropTypes.number.isRequired,
};
