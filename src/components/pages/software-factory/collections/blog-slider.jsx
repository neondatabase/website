'use client';

import PropTypes from 'prop-types';
import { useEffect, useId, useRef, useState } from 'react';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import ChevronIcon from 'icons/chevron-right-lg.inline.svg';
import { cn } from 'utils/cn';

const BlogSlider = ({ header, label, children }) => {
  const listId = useId();
  const listRef = useRef(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  useEffect(() => {
    const list = listRef.current;
    const update = () => {
      setCanGoBack(list.scrollLeft > 1);
      setCanGoForward(list.scrollLeft + list.clientWidth < list.scrollWidth - 1);
    };

    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener('scroll', update);
    };
  }, []);

  const move = (direction) => {
    const list = listRef.current;
    // The last scroll step can be shorter than a full card.
    const start = list.firstElementChild.offsetLeft;
    const offsets = Array.from(list.children, (card) => card.offsetLeft - start);
    const left =
      direction === -1
        ? offsets.findLast((offset) => offset < list.scrollLeft - 1)
        : offsets.find((offset) => offset > list.scrollLeft + 1);
    if (left !== undefined) list.scrollTo({ left });
  };

  const handleKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const previous = event.key === 'ArrowLeft';
    const card = event.target.closest('li');
    if (card) {
      const next = previous ? card.previousElementSibling : card.nextElementSibling;
      next?.querySelector('a')?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: 'nearest', inline: 'start' });
    } else {
      move(previous ? -1 : 1);
    }
  };

  return (
    <div
      className="md:flex md:flex-col"
      role="region"
      aria-label={label}
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
    >
      <Container className="z-10 flex items-end justify-between gap-8 md:contents" size="1344">
        <div className="min-w-0 md:mx-5">{header}</div>
        <div className="flex shrink-0 gap-3 md:order-last md:mt-6 md:ml-5">
          {[-1, 1].map((direction) => (
            <Button
              key={direction}
              type="button"
              theme="outlined"
              className={cn(
                'size-11 rounded-none disabled:pointer-events-none disabled:[&_svg]:opacity-40',
                'enabled:hover:bg-white enabled:hover:text-black-pure',
                'enabled:focus-visible:border-white enabled:focus-visible:bg-white enabled:focus-visible:text-black-pure',
                'enabled:active:border-white enabled:active:bg-white enabled:active:text-black-pure'
              )}
              aria-controls={listId}
              aria-label={direction === -1 ? 'Previous blog post' : 'Next blog post'}
              disabled={direction === -1 ? !canGoBack : !canGoForward}
              handleClick={() => move(direction)}
            >
              <ChevronIcon
                className={cn('w-2.5', direction === -1 ? 'mr-0.5 rotate-180' : 'ml-0.5')}
                aria-hidden
              />
            </Button>
          ))}
        </div>
      </Container>
      <ul
        id={listId}
        ref={listRef}
        className={cn(
          'mt-14 no-scrollbars grid snap-x snap-mandatory grid-flow-col overflow-x-auto overscroll-x-contain motion-safe:scroll-smooth lg:mt-12 md:mt-8',
          // Keep the first and last posts aligned with the 1344px section header.
          'scroll-px-(--gutter) px-(--gutter) [--gutter:max(2rem,50%-42rem)] md:[--gutter:1.25rem]',
          'gap-(--gap) [--gap:2rem] xl:[--gap:1.5rem]',
          'auto-cols-[calc((100%-2*var(--gap))/3)] lg:auto-cols-[calc((100%-var(--gap))/2)] md:auto-cols-[100%]'
        )}
      >
        {children}
      </ul>
    </div>
  );
};

BlogSlider.propTypes = {
  header: PropTypes.node.isRequired,
  label: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
};

export default BlogSlider;
