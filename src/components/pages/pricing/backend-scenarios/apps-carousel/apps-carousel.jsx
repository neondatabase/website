'use client';

import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import ChevronIcon from 'icons/chevron-down.inline.svg';
import { cn } from 'utils/cn';

import AppCard from '../app-card';

const AUTOPLAY_MS = 7000;

const ArrowButton = ({ direction, onClick }) => (
  <button
    type="button"
    className="flex size-9 items-center justify-center border border-gray-new-30 text-white transition-colors hover:bg-gray-new-15 focus-visible:bg-gray-new-15 focus-visible:outline-hidden"
    aria-label={direction === 'prev' ? 'Previous example app' : 'Next example app'}
    onClick={onClick}
  >
    <ChevronIcon
      className={cn('size-4', direction === 'prev' ? 'rotate-90' : '-rotate-90')}
      aria-hidden
    />
  </button>
);

ArrowButton.propTypes = {
  direction: PropTypes.oneOf(['prev', 'next']).isRequired,
  onClick: PropTypes.func.isRequired,
};

const AppsCarousel = ({ scenarios }) => {
  const trackRef = useRef(null);
  const [active, setActive] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);

  const scrollToIndex = useCallback((index) => {
    const track = trackRef.current;
    if (!track) return;
    const slides = track.children;
    const target = slides[(index + slides.length) % slides.length];
    track.scrollTo({ left: target.offsetLeft - track.offsetLeft, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(Number(entry.target.dataset.index));
        });
      },
      { root: track, threshold: 0.6 }
    );
    Array.from(track.children).forEach((slide) => observer.observe(slide));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (isPaused || isStopped || reduceMotion) return undefined;
    const timer = setTimeout(() => scrollToIndex(active + 1), AUTOPLAY_MS);
    return () => clearTimeout(timer);
  }, [active, isPaused, isStopped, scrollToIndex]);

  const goTo = (index) => {
    setIsStopped(true);
    scrollToIndex(index);
  };

  return (
    <div
      className="mt-10"
      role="region"
      aria-roledescription="carousel"
      aria-label="Example apps"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <ul className="flex flex-wrap gap-1.5" aria-label="Choose an example app">
          {scenarios.map(({ id, name }, index) => (
            <li key={id}>
              <button
                type="button"
                className={cn(
                  'border px-3 py-1.5 text-[14px] tracking-extra-tight transition-colors',
                  index === active
                    ? 'border-white bg-white text-black'
                    : 'border-gray-new-30 text-gray-new-70 hover:border-gray-new-50 hover:text-white'
                )}
                aria-current={index === active}
                onClick={() => goTo(index)}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            className="flex size-9 items-center justify-center border border-gray-new-30 text-white transition-colors hover:bg-gray-new-15 focus-visible:bg-gray-new-15 focus-visible:outline-hidden"
            aria-label={isStopped ? 'Play carousel' : 'Pause carousel'}
            aria-pressed={isStopped}
            onClick={() => setIsStopped((stopped) => !stopped)}
          >
            {isStopped ? (
              <svg className="size-3.5" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
                <path d="M3 1.5v11l9-5.5-9-5.5Z" />
              </svg>
            ) : (
              <svg className="size-3.5" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
                <path d="M3 1.5h3v11H3zM8 1.5h3v11H8z" />
              </svg>
            )}
          </button>
          <div className="flex gap-2 md:hidden">
            <ArrowButton direction="prev" onClick={() => goTo(active - 1)} />
            <ArrowButton direction="next" onClick={() => goTo(active + 1)} />
          </div>
        </div>
      </div>

      <div
        ref={trackRef}
        className="no-scrollbars flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth [scrollbar-width:none]"
      >
        {scenarios.map((scenario, index) => (
          <div
            key={scenario.id}
            className="w-[88%] shrink-0 snap-start lg:w-[92%] md:w-full"
            data-index={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${scenarios.length}: ${scenario.name}`}
          >
            <AppCard
              {...scenario}
              className={cn(
                'transition-opacity duration-500',
                index === active ? 'opacity-100' : 'opacity-50'
              )}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 flex justify-center gap-1.5" aria-hidden>
        {scenarios.map(({ id }, index) => (
          <span
            key={id}
            className={cn(
              'h-1 transition-all duration-300',
              index === active ? 'w-8 bg-green-52' : 'w-4 bg-gray-new-30'
            )}
          />
        ))}
      </div>
    </div>
  );
};

AppsCarousel.propTypes = {
  scenarios: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired })).isRequired,
};

export default AppsCarousel;
