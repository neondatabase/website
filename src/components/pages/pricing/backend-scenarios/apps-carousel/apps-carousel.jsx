'use client';

import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';

import ChevronIcon from 'icons/chevron-down.inline.svg';
import { cn } from 'utils/cn';

import AppCard from '../app-card';

const AUTOPLAY_MS = 7000;

const controlClassName =
  'flex size-9 items-center justify-center border border-gray-new-30 text-white transition-colors hover:border-gray-new-50 hover:bg-gray-new-10';

// Fades only the edges that have more content behind them. The chips stay in
// the DOM; the mask is purely visual.
const edgeMask = (fadeStart, fadeEnd) =>
  `linear-gradient(to right, ${fadeStart ? 'transparent' : 'black'} 0, black var(--fade), black calc(100% - var(--fade)), ${fadeEnd ? 'transparent' : 'black'} 100%)`;

const useScrollEdges = (ref) => {
  const [edges, setEdges] = useState({ atStart: true, atEnd: false });

  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { scrollLeft, scrollWidth, clientWidth } = element;
        setEdges({
          atStart: scrollLeft <= 1,
          atEnd: scrollLeft + clientWidth >= scrollWidth - 1,
        });
      });
    };
    update();
    element.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [ref]);

  return edges;
};

const ArrowButton = ({ direction, onClick }) => (
  <button
    type="button"
    className={controlClassName}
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
  const chipsRef = useRef(null);
  const fillRef = useRef(null);
  const progressRef = useRef(null);
  const isPausedRef = useRef(false);
  const targetIndexRef = useRef(null);
  const targetTimeoutRef = useRef(null);
  const [active, setActive] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isStopped, setIsStopped] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  const chips = useScrollEdges(chipsRef);

  const scrollToIndex = useCallback((index) => {
    const trackElement = trackRef.current;
    if (!trackElement) return;
    const slides = trackElement.children;
    const targetIndex = (index + slides.length) % slides.length;
    // Mark the target as active right away and ignore the slides the track
    // passes on its way, so the chips and progress don't flicker.
    targetIndexRef.current = targetIndex;
    clearTimeout(targetTimeoutRef.current);
    targetTimeoutRef.current = setTimeout(() => {
      targetIndexRef.current = null;
    }, 1500);
    setActive(targetIndex);
    trackElement.scrollTo({
      left: slides[targetIndex].offsetLeft - trackElement.offsetLeft,
      behavior: 'auto',
    });
  }, []);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduceMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const trackElement = trackRef.current;
    if (!trackElement) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const index = Number(entry.target.dataset.index);
          if (targetIndexRef.current !== null && index !== targetIndexRef.current) return;
          targetIndexRef.current = null;
          setActive(index);
        });
      },
      { root: trackElement, threshold: 0.6 }
    );
    Array.from(trackElement.children).forEach((slide) => observer.observe(slide));
    return () => {
      observer.disconnect();
      clearTimeout(targetTimeoutRef.current);
    };
  }, []);

  // Keep the active chip in view when the chip row scrolls on smaller screens.
  useEffect(() => {
    const list = chipsRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    const chip = list.children[active];
    list.scrollTo({
      left: chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  }, [active, reduceMotion]);

  // The progress fill drives autoplay: the next slide shows when the fill
  // completes, and hovering or focusing the carousel freezes both.
  useEffect(() => {
    const fill = fillRef.current;
    if (!fill || isStopped || reduceMotion || typeof fill.animate !== 'function') {
      return undefined;
    }
    const animation = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: AUTOPLAY_MS,
      easing: 'linear',
      fill: 'forwards',
    });
    if (isPausedRef.current) animation.pause();
    animation.onfinish = () => scrollToIndex(active + 1);
    progressRef.current = animation;
    return () => {
      animation.cancel();
      progressRef.current = null;
    };
  }, [active, isStopped, reduceMotion, scrollToIndex]);

  useEffect(() => {
    isPausedRef.current = isPaused;
    const animation = progressRef.current;
    if (!animation) return;
    if (isPaused) animation.pause();
    else animation.play();
  }, [isPaused]);

  const goTo = (index) => {
    setIsStopped(true);
    scrollToIndex(index);
  };

  const isAutoplaying = !isStopped && !reduceMotion;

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
      <ul
        ref={chipsRef}
        className="relative -m-1 no-scrollbars flex gap-1.5 overflow-x-auto p-1 [--fade:32px] md:-mx-5 md:px-5"
        style={{ maskImage: edgeMask(!chips.atStart, !chips.atEnd) }}
        aria-label="Choose an example app"
      >
        {scenarios.map(({ id, name }, index) => (
          <li className="shrink-0" key={id}>
            <button
              type="button"
              className={cn(
                'h-9 border px-3 text-[14px] leading-none tracking-extra-tight whitespace-nowrap transition-colors',
                index === active
                  ? 'border-white bg-white text-black'
                  : 'border-gray-new-20 text-gray-new-70 hover:border-gray-new-50 hover:text-white focus-visible:text-white'
              )}
              aria-current={index === active}
              onClick={() => goTo(index)}
            >
              {name}
            </button>
          </li>
        ))}
      </ul>

      <div
        ref={trackRef}
        className="mt-5 no-scrollbars flex snap-x snap-mandatory gap-4 overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#38A57D] motion-safe:scroll-smooth"
      >
        {scenarios.map((scenario, index) => (
          <div
            key={scenario.id}
            className="w-full shrink-0 snap-start"
            data-index={index}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${scenarios.length}: ${scenario.name}`}
          >
            <AppCard {...scenario} />
          </div>
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4" aria-hidden>
          <span className="font-sans text-[13px] leading-none tracking-extra-tight whitespace-nowrap text-gray-new-60 tabular-nums">
            {String(active + 1).padStart(2, '0')} / {String(scenarios.length).padStart(2, '0')}
          </span>
          <div className="flex min-w-0 gap-1">
            {scenarios.map(({ id }, index) => (
              <span key={id} className="relative h-0.5 w-10 overflow-hidden bg-gray-new-20 sm:w-6">
                {index === active && (
                  <span
                    key={`${active}-${isAutoplaying}`}
                    ref={fillRef}
                    className="absolute inset-0 origin-left bg-white"
                  />
                )}
              </span>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          {!reduceMotion && (
            <button
              type="button"
              className={controlClassName}
              aria-label={isStopped ? 'Resume slideshow' : 'Pause slideshow'}
              onClick={() => {
                setIsStopped(!isStopped);
                if (isStopped) setIsPaused(false);
              }}
            >
              <svg aria-hidden="true" className="size-4" viewBox="0 0 16 16" fill="currentColor">
                <path d={isStopped ? 'M4 2v12l10-6z' : 'M3 2h3v12H3zM10 2h3v12h-3z'} />
              </svg>
            </button>
          )}
          <ArrowButton direction="prev" onClick={() => goTo(active - 1)} />
          <ArrowButton direction="next" onClick={() => goTo(active + 1)} />
        </div>
      </div>
    </div>
  );
};

AppsCarousel.propTypes = {
  scenarios: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.string.isRequired })).isRequired,
};

export default AppsCarousel;
