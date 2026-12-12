'use client';

import PropTypes from 'prop-types';

import { cn } from 'utils/cn';

import dotPattern from './images/dot-pattern.png';

// Original full texture from Figma node 32096:42539; page-local hover treatment.
const TemplatePattern = ({ children, className }) => {
  const updatePosition = (event) => {
    if (event.pointerType === 'touch') return;

    const { currentTarget, clientX, clientY } = event;
    const { style } = currentTarget;
    const { left, top } = currentTarget.getBoundingClientRect();
    style.setProperty('--pattern-x', `${clientX - left}px`);
    style.setProperty('--pattern-y', `${clientY - top}px`);

    if (
      !style.getPropertyValue('--pattern-mask-image') &&
      window.matchMedia('(hover: hover) and (pointer: fine)').matches
    ) {
      style.setProperty('--pattern-mask-image', `url(${dotPattern.src})`);
    }
  };

  return (
    <div
      className={cn('group/template-pattern relative isolate min-w-0 overflow-hidden', className)}
      data-template-pattern
      onPointerEnter={updatePosition}
      onPointerMove={updatePosition}
    >
      {/* Slant the inner fade so the pattern reaches farther left at the bottom. */}
      <div
        className="pointer-events-none absolute inset-px [mask-image:linear-gradient(120deg,transparent_35%,#000_65%)] opacity-0 mix-blend-screen transition-opacity duration-400 ease-[ease-out] motion-reduce:transition-none lg:[mask-image:linear-gradient(to_bottom,transparent_90px,#000_125px),linear-gradient(120deg,transparent_15%,#000_65%)] lg:[mask-composite:intersect] [@media(pointer:fine)]:group-hover/template-pattern:opacity-50"
        aria-hidden="true"
      >
        <div className="absolute inset-0 [mask-image:radial-gradient(ellipse_240px_110px_at_var(--pattern-x,70%)_var(--pattern-y,50%),#000_0%,rgb(0_0_0_/_45%)_28%,rgb(0_0_0_/_12%)_65%,transparent_100%)]">
          <div
            className="absolute inset-0 bg-[linear-gradient(105deg,#34d59a_25%,color-mix(in_srgb,#34d59a_35%,#f0dac1)_65%,#db6c3e)] [mask-size:1056px_1056px] [mask-position:right_center] mask-no-repeat"
            style={{
              maskImage: 'var(--pattern-mask-image, linear-gradient(transparent, transparent))',
            }}
          />
        </div>
      </div>
      {children}
    </div>
  );
};

TemplatePattern.propTypes = {
  children: PropTypes.node.isRequired,
  className: PropTypes.string,
};

export default TemplatePattern;
