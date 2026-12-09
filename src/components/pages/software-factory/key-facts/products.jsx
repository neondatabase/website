'use client';

// Based on the product cards in the homepage's second section
// (components/pages/home/build-your-backend/services.jsx): the same staggered columns,
// one video playing at a time, hover to play, and a slider on smaller screens. Here there
// are four products, each with a link to its docs, and the MCP Server card is a coded animation
// (McpAccess) that plays and hands over like the videos.

import Image from 'next/image';
import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';

import Link from 'components/shared/link';
import ArrowRightIcon from 'icons/arrow-right.inline.svg';
import { cn } from 'utils/cn';

import McpAccess from './mcp-access';

const SLIDER_VIEWPORT_QUERY = '(max-width: 63.9375rem)';
const COMPACT_SLIDER_VIEWPORT_QUERY = '(max-width: 33.6875rem)';
const VIDEO_SWITCH_DELAY_MS = 20;
const VIDEO_DIRECTORY = '/videos/pages/backend-platform/backend-services';

const getScrollPaddingLeft = (element) => {
  const scrollPaddingLeft = Number.parseFloat(window.getComputedStyle(element).scrollPaddingLeft);

  return Number.isNaN(scrollPaddingLeft) ? 0 : scrollPaddingLeft;
};

/*
  Service video optimization:
    webm: ffmpeg -i input.mp4 -map 0:v:0 -c:v libvpx-vp9 -crf 42 -b:v 0 -pix_fmt yuv420p -deadline good -cpu-used 2 -row-mt 1 -an output.webm
    mp4:  ffmpeg -i input.mp4 -map 0:v:0 -c:v libx265 -crf 30 -preset slow -pix_fmt yuv420p -tag:v hvc1 -movflags faststart -an output.mp4
    poster: ffmpeg -i output.webm -map 0:v:0 -vf "select=eq(n\,0)" -frames:v 1 -fps_mode vfr -q:v 1 output.jpg
*/

const ServiceVideo = ({
  height,
  isActive,
  onEnded,
  shouldLoop,
  title,
  videoBase,
  version,
  width,
}) => {
  const videoRef = useRef(null);
  const endDelayTimeoutRef = useRef(null);
  const shouldLoopRef = useRef(shouldLoop);
  const onEndedRef = useRef(onEnded);
  // The versions from the /lakebase backend services section, made for a gray-new-10
  // section background.
  const posterImagePath = `${VIDEO_DIRECTORY}/${videoBase}.jpg`;

  useEffect(() => {
    shouldLoopRef.current = shouldLoop;
  }, [shouldLoop]);

  useEffect(() => {
    onEndedRef.current = onEnded;
  }, [onEnded]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isActive) {
      video.pause();
      video.currentTime = 0;
      return;
    }

    video.currentTime = 0;
    const playPromise = video.play();
    if (playPromise !== undefined) {
      playPromise.catch((error) => {
        console.error(`Error attempting to play ${title} video:`, error);
      });
    }
  }, [isActive, title]);

  useEffect(() => () => window.clearTimeout(endDelayTimeoutRef.current), []);

  useEffect(() => {
    if (!isActive) {
      window.clearTimeout(endDelayTimeoutRef.current);
    }
  }, [isActive]);

  const handleEnded = useCallback(() => {
    const video = videoRef.current;

    window.clearTimeout(endDelayTimeoutRef.current);
    endDelayTimeoutRef.current = window.setTimeout(() => {
      if (shouldLoopRef.current && video) {
        video.currentTime = 0;
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch((error) => {
            console.error(`Error attempting to loop ${title} video:`, error);
          });
        }
        return;
      }

      onEndedRef.current();
    }, VIDEO_SWITCH_DELAY_MS);
  }, [title]);

  return (
    <>
      <Image
        className="absolute inset-0 h-full w-full object-cover"
        src={posterImagePath}
        alt=""
        width={width}
        height={height}
        loading="lazy"
        decoding="async"
        aria-hidden="true"
      />
      <video
        className={cn(
          'absolute inset-0 h-full w-full object-cover transition-opacity duration-200',
          isActive ? 'opacity-100' : 'opacity-0'
        )}
        ref={videoRef}
        preload={isActive ? 'auto' : 'none'}
        muted
        playsInline
        poster={posterImagePath}
        width={width}
        height={height}
        aria-hidden="true"
        onEnded={handleEnded}
      >
        <source src={`${VIDEO_DIRECTORY}/${videoBase}.webm?updated=${version}`} type="video/webm" />
        <source src={`${VIDEO_DIRECTORY}/${videoBase}.mp4?updated=${version}`} type="video/mp4" />
      </video>
    </>
  );
};

ServiceVideo.propTypes = {
  height: PropTypes.number.isRequired,
  isActive: PropTypes.bool.isRequired,
  onEnded: PropTypes.func.isRequired,
  shouldLoop: PropTypes.bool.isRequired,
  title: PropTypes.string.isRequired,
  videoBase: PropTypes.string.isRequired,
  version: PropTypes.string.isRequired,
  width: PropTypes.number.isRequired,
};

const Products = ({ items }) => {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [autoPlayIndex, setAutoPlayIndex] = useState(null);
  const [isSliderViewport, setIsSliderViewport] = useState(false);
  const [trailingSpacerWidth, setTrailingSpacerWidth] = useState(0);
  const listRef = useRef(null);
  const itemRefs = useRef([]);
  const isUserScrollingRef = useRef(false);
  const { ref: inViewRef, inView: isListInView } = useInView({ threshold: 0.2 });
  const { ref: autoPlayInViewRef, inView: isAutoPlayInView } = useInView({ threshold: 0.4 });

  const setListRef = useCallback(
    (node) => {
      listRef.current = node;
      inViewRef(node);
      autoPlayInViewRef(node);
    },
    [autoPlayInViewRef, inViewRef]
  );

  const updateTrailingSpacerWidth = useCallback(() => {
    const list = listRef.current;
    const lastItem = itemRefs.current[items.length - 1];
    if (!list || !lastItem) return;

    if (window.matchMedia(COMPACT_SLIDER_VIEWPORT_QUERY).matches) {
      setTrailingSpacerWidth(0);
      return;
    }

    const nextWidth = Math.max(
      0,
      list.clientWidth - getScrollPaddingLeft(list) - lastItem.offsetWidth
    );

    setTrailingSpacerWidth((currentWidth) =>
      Math.abs(currentWidth - nextWidth) > 1 ? nextWidth : currentWidth
    );
  }, [items.length]);

  const syncAutoPlayIndexWithSliderScroll = useCallback(() => {
    const list = listRef.current;
    if (!list) return;

    const scrollPosition = list.scrollLeft + getScrollPaddingLeft(list);
    const closestIndex = itemRefs.current.reduce(
      (closest, item, index) => {
        if (!item) return closest;

        const distance = Math.abs(item.offsetLeft - scrollPosition);

        return distance < closest.distance ? { distance, index } : closest;
      },
      { distance: Number.POSITIVE_INFINITY, index: null }
    ).index;

    if (closestIndex !== null) {
      setAutoPlayIndex((currentIndex) =>
        currentIndex === closestIndex ? currentIndex : closestIndex
      );
    }
  }, []);

  useEffect(() => {
    const mediaQuery = window.matchMedia(SLIDER_VIEWPORT_QUERY);
    const update = () => {
      setIsSliderViewport(mediaQuery.matches);

      if (!mediaQuery.matches) {
        setTrailingSpacerWidth(0);
      }
    };

    update();
    mediaQuery.addEventListener('change', update);

    return () => mediaQuery.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (isSliderViewport) {
      setHoveredIndex(null);
    }
  }, [isSliderViewport]);

  useEffect(() => {
    if (isAutoPlayInView && hoveredIndex === null) {
      setAutoPlayIndex((currentIndex) => currentIndex ?? 0);
    }
  }, [hoveredIndex, isAutoPlayInView]);

  useEffect(() => {
    if (!isSliderViewport || !isAutoPlayInView || hoveredIndex !== null || autoPlayIndex === null) {
      return;
    }

    const list = listRef.current;
    const item = itemRefs.current[autoPlayIndex];
    if (!list || !item || isUserScrollingRef.current) return;

    list.scrollTo({
      left: item.offsetLeft - getScrollPaddingLeft(list),
      behavior: 'smooth',
    });
  }, [autoPlayIndex, hoveredIndex, isAutoPlayInView, isSliderViewport]);

  useEffect(() => {
    const list = listRef.current;
    if (!isSliderViewport || !isAutoPlayInView || !list) {
      return undefined;
    }

    let animationFrameId;
    let userScrollTimeoutId;

    const finishUserScroll = () => {
      syncAutoPlayIndexWithSliderScroll();
      isUserScrollingRef.current = false;
    };

    const scheduleUserScrollEnd = () => {
      window.clearTimeout(userScrollTimeoutId);
      userScrollTimeoutId = window.setTimeout(finishUserScroll, 250);
    };

    const markUserScroll = () => {
      isUserScrollingRef.current = true;
      scheduleUserScrollEnd();
    };

    const handleScroll = () => {
      if (!isUserScrollingRef.current || hoveredIndex !== null) return;

      scheduleUserScrollEnd();
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = window.requestAnimationFrame(syncAutoPlayIndexWithSliderScroll);
    };

    list.addEventListener('pointerdown', markUserScroll, { passive: true });
    list.addEventListener('touchstart', markUserScroll, { passive: true });
    list.addEventListener('wheel', markUserScroll, { passive: true });
    list.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.clearTimeout(userScrollTimeoutId);
      list.removeEventListener('pointerdown', markUserScroll);
      list.removeEventListener('touchstart', markUserScroll);
      list.removeEventListener('wheel', markUserScroll);
      list.removeEventListener('scroll', handleScroll);
    };
  }, [hoveredIndex, isAutoPlayInView, isSliderViewport, syncAutoPlayIndexWithSliderScroll]);

  useEffect(() => {
    if (!isSliderViewport || !isListInView) {
      return undefined;
    }

    let animationFrameId;
    const requestUpdate = () => {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = window.requestAnimationFrame(updateTrailingSpacerWidth);
    };

    requestUpdate();
    window.addEventListener('resize', requestUpdate);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', requestUpdate);
    };
  }, [isListInView, isSliderViewport, updateTrailingSpacerWidth]);

  const handleAutoPlayVideoEnd = useCallback(() => {
    if (!isAutoPlayInView || hoveredIndex !== null) return;

    setAutoPlayIndex((currentIndex) =>
      currentIndex === null ? 0 : (currentIndex + 1) % items.length
    );
  }, [hoveredIndex, isAutoPlayInView, items.length]);

  const handleMouseEnter = useCallback(
    (index) => {
      if (isSliderViewport) return;

      setHoveredIndex(index);
      setAutoPlayIndex(index);
    },
    [isSliderViewport]
  );

  const handleMouseLeave = useCallback(() => {
    if (!isSliderViewport) {
      setHoveredIndex(null);
    }
  }, [isSliderViewport]);

  return (
    <ul
      className="grid grid-cols-4 items-end gap-4 lg:-mx-5 lg:no-scrollbars lg:flex lg:snap-x lg:snap-mandatory lg:scroll-px-5 lg:items-start lg:gap-x-6 lg:overflow-x-auto lg:px-5"
      ref={setListRef}
    >
      {items.map((item, index) => {
        const { product, description, url, media } = item;
        const activeIndex = hoveredIndex ?? (isAutoPlayInView ? autoPlayIndex : null);
        const isActive = activeIndex === index;
        const shouldLoop = !isSliderViewport && hoveredIndex === index;

        return (
          <li
            className={cn(
              'group flex min-w-0 cursor-default flex-col text-white transition-opacity duration-200',
              'lg:w-72 lg:shrink-0 lg:snap-start',
              isActive
                ? 'opacity-100'
                : cn('opacity-80', !isSliderViewport && 'group-hover:opacity-100')
            )}
            key={product}
            ref={(node) => {
              itemRefs.current[index] = node;
            }}
            onMouseEnter={() => handleMouseEnter(index)}
            onMouseLeave={handleMouseLeave}
          >
            <p className="max-w-72 text-lg leading-tight tracking-extra-tight text-gray-new-60 lg:text-base">
              <span className="font-medium text-white">{product}.</span> {description}
            </p>
            {/* The link style of the homepage cards: white text, gray arrow that turns white. */}
            <Link
              className="group/product-link mt-3 block w-fit rounded-sm text-base leading-normal text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-45"
              to={url}
            >
              <span className="inline-flex items-center gap-2">
                Learn more
                <ArrowRightIcon
                  className="-mb-px size-3.5 shrink-0 text-gray-new-60 group-hover/product-link:text-white group-focus-visible/product-link:text-white motion-safe:transition-[color,translate] motion-safe:duration-200 motion-safe:group-hover/product-link:translate-x-[3px]"
                  aria-hidden
                />
              </span>
              <span className="sr-only"> about {product}</span>
            </Link>
            <span
              className={cn(
                'relative mt-4 block w-full overflow-hidden ring-1 ring-white/5',
                // The MCP card has no video, so it takes the videos' own background color.
                media.type === 'mcp' ? 'bg-[#1c2021]' : 'bg-[#111315]',
                media.aspectRatio
              )}
              aria-hidden
            >
              {media.type === 'mcp' ? (
                <McpAccess
                  isActive={isActive}
                  onEnded={handleAutoPlayVideoEnd}
                  shouldLoop={shouldLoop}
                />
              ) : (
                <ServiceVideo
                  height={media.height}
                  isActive={isActive}
                  onEnded={handleAutoPlayVideoEnd}
                  shouldLoop={shouldLoop}
                  title={product}
                  videoBase={media.videoBase}
                  version={media.version}
                  width={media.width}
                />
              )}
            </span>
          </li>
        );
      })}
      <li
        className="hidden shrink-0 lg:block"
        style={{ width: trailingSpacerWidth }}
        aria-hidden="true"
      />
    </ul>
  );
};

Products.propTypes = {
  items: PropTypes.arrayOf(
    PropTypes.shape({
      product: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
      media: PropTypes.shape({
        type: PropTypes.oneOf(['video', 'mcp']).isRequired,
        aspectRatio: PropTypes.string.isRequired,
        videoBase: PropTypes.string,
        version: PropTypes.string,
        width: PropTypes.number,
        height: PropTypes.number,
      }).isRequired,
    })
  ).isRequired,
};

export default Products;
