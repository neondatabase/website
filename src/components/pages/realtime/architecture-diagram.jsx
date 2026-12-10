'use client';

import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useInView } from 'react-intersection-observer';
import { useMedia } from 'react-use';

import { cn } from 'utils/cn';

import {
  ARCHITECTURE_ITEMS as ITEMS,
  POPUP_HEIGHT,
  POPUP_WIDTH,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  TIMING,
} from './architecture-motion';
import ArchitecturePopup from './architecture-popup';

// Everything inside the stage uses the Figma frame's 1344 × 637 coordinates.
// The stage scales to the container width; popups stay at their design size.
const VIEWPORT_MARGIN = 16;
const COMPACT_MARGIN = 8;
const COMPACT_QUERY = '(max-width: 767px)';
const ARIA_LABEL =
  'Realtime architecture. Application queries go to the primary Postgres. Live queries run on a replica that updates on write, and the Live SQL API sends changed rows to browsers, servers, and agents. Pageserver serves reads and Safekeepers handle writes in shared Lakebase storage. Child branches inherit Realtime.';

const LABEL_CLASSES =
  'absolute font-mono text-[12px] leading-normal tracking-[-0.02em] whitespace-nowrap text-[#494b50]';
const PATTERN_CLASSES =
  'bg-[repeating-linear-gradient(90deg,transparent_0_5.5px,#d4e4dc_5.5px_6.5px)]';

const Box = ({ x, y, width, height = 99, header, title, subtitle }) => (
  <div
    className="absolute flex flex-col overflow-hidden border border-[#18191b] bg-[#cae6dc]"
    style={{ left: x, top: y, width, height }}
  >
    <div className="flex h-8 shrink-0 items-center justify-center border-b border-[#18191b] bg-[#e8f5f5] text-[12px] leading-none tracking-[-0.02em] text-[#797d86]">
      {header}
    </div>
    <div className="flex flex-1 flex-col items-center justify-center gap-1.5 text-center leading-normal whitespace-nowrap">
      <p className="text-[14px] font-medium tracking-[-0.02em] text-black">{title}</p>
      <p className="font-mono text-[12px] tracking-[-0.02em] text-[#494b50]">{subtitle}</p>
    </div>
  </div>
);

Box.propTypes = {
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  width: PropTypes.number.isRequired,
  height: PropTypes.number,
  header: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  subtitle: PropTypes.string.isRequired,
};

const Label = ({ x, y, children }) => (
  <p className={LABEL_CLASSES} style={{ left: x, top: y }}>
    {children}
  </p>
);

Label.propTypes = {
  x: PropTypes.number.isRequired,
  y: PropTypes.number.isRequired,
  children: PropTypes.node.isRequired,
};

// Solid lines end in filled heads, dashed lines in open heads filled with the
// background behind them.
const head = (x, y, direction) =>
  ({
    up: `${x - 3.5},${y + 6} ${x + 3.5},${y + 6} ${x},${y}`,
    down: `${x - 3.5},${y - 6} ${x + 3.5},${y - 6} ${x},${y}`,
    left: `${x + 6},${y - 3.5} ${x + 6},${y + 3.5} ${x},${y}`,
    right: `${x - 6},${y - 3.5} ${x - 6},${y + 3.5} ${x},${y}`,
  })[direction];

const Arrows = () => (
  <svg
    className="absolute inset-0"
    width={STAGE_WIDTH}
    height={STAGE_HEIGHT}
    viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
    fill="none"
    aria-hidden
  >
    {/* As on the homepage diagram, no line touches a box or a hotspot: each
        starts 6 px from its source and its head stops 8 px short of the target. */}
    <g stroke="#18191b">
      {/* app queries */}
      <path d="M187 83V325" />
      {/* live results, changed rows */}
      <path d="M531 105V91M531 333V230" strokeDasharray="3 3" />
      {/* writes to the live query engine */}
      <path d="M326 410h58" strokeDasharray="3 3" />
      {/* reads, writes to safekeepers, WAL, pages */}
      <path d="M670 394h54M670 525h54M873 470v-12M1022 394h22" />
    </g>
    <g fill="#18191b">
      <polygon points={head(187, 331, 'down')} />
      <polygon points={head(730, 394, 'right')} />
      <polygon points={head(730, 525, 'right')} />
      <polygon points={head(873, 452, 'up')} />
      <polygon points={head(1016, 394, 'left')} />
      <polygon points={head(1050, 394, 'right')} />
    </g>
    <g stroke="#18191b" strokeLinejoin="round">
      <polygon points={head(531, 85, 'up')} fill="#d8e9e1" />
      <polygon points={head(531, 224, 'up')} fill="#d8e9e1" />
      <polygon points={head(390, 410, 'right')} fill="#f9fbfa" />
    </g>
  </svg>
);

const ComputeIcon = () => (
  <svg className="size-3" viewBox="0 0 12 12" fill="none" stroke="#797d86" aria-hidden>
    <path d="M7.25 1.25h3.5v3.5M10.75 1.25 7.5 4.5M4.75 10.75h-3.5v-3.5M1.25 10.75 4.5 7.5" />
  </svg>
);

const StorageIcon = () => (
  <svg className="size-3.5" viewBox="0 0 14 14" fill="none" stroke="#797d86" aria-hidden>
    <path d="M4 11.25h6.25a2.75 2.75 0 0 0 .4-5.47A3.75 3.75 0 0 0 3.4 5.1 3.1 3.1 0 0 0 4 11.25Z" />
  </svg>
);

const BrowserIcon = () => (
  <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="#18191b" aria-hidden>
    <rect x="2.5" y="4.5" width="19" height="15" rx="1.5" />
    <path d="M2.5 8.5h19M5.5 6.5h.01M7.5 6.5h.01M9.5 6.5h.01" strokeLinecap="round" />
  </svg>
);

const Diagram = () => (
  <>
    <div className={cn('absolute inset-0 bg-[#d8e9e1]', PATTERN_CLASSES)} />

    <div className="absolute top-6 left-6 flex h-[53px] w-[1295px] items-center justify-center gap-3 border border-[rgba(24,25,27,0.4)] bg-white">
      <BrowserIcon />
      <p className="text-[16px] leading-normal font-medium tracking-[-0.02em] text-black">
        Your application
      </p>
      <span className="w-1" />
      <ul className="flex gap-1.5" aria-label="Realtime clients">
        {['Browser', 'Server', 'Agent'].map((client) => (
          <li
            className="border border-[rgba(24,25,27,0.3)] px-2.5 py-1.5 font-mono text-[12px] leading-normal text-[#494b50]"
            key={client}
          >
            {client}
          </li>
        ))}
      </ul>
    </div>

    <div className="absolute top-[255px] left-6 h-[349px] w-[1296px] border border-[rgba(24,25,27,0.4)] bg-[#e4efea]" />
    <p className="absolute top-[275px] left-11 text-[16px] leading-normal tracking-[-0.02em] text-[#242628]">
      Lakebase
    </p>

    {[
      { x: 41, width: 636, label: 'Compute', icon: <ComputeIcon /> },
      { x: 725, width: 578, label: 'Storage', icon: <StorageIcon /> },
    ].map(({ x, width, label, icon }) => (
      <div key={label}>
        <div
          className="absolute top-[304px] h-[283px] border border-dashed border-[rgba(24,25,27,0.4)] bg-[#f9fbfa]"
          style={{ left: x, width }}
        />
        <p
          className="absolute top-[317px] flex items-center gap-2 text-[14px] leading-normal tracking-[-0.02em] text-[#494b50]"
          style={{ left: x + 13 }}
        >
          {icon}
          {label}
        </p>
      </div>
    ))}

    <div
      className={cn(
        'absolute top-[464px] left-[54px] flex h-24 w-[610px] flex-col items-center justify-center gap-1.5 border border-[rgba(24,25,27,0.3)] bg-[#edf3f0] leading-normal whitespace-nowrap',
        'bg-[repeating-linear-gradient(90deg,transparent_0_5.5px,rgba(24,25,27,0.025)_5.5px_6.5px)]'
      )}
    >
      <p className="text-[14px] font-medium tracking-[-0.02em] text-black/40">
        Postgres + Live query engine
      </p>
      <p className="font-mono text-[12px] tracking-[-0.02em] text-[#494b50]/40">
        (child branch · realtime inherited)
      </p>
    </div>

    <Arrows />

    <Box
      x={373}
      y={117}
      width={316}
      header="Realtime"
      title="Live SQL API"
      subtitle="holds subscriptions"
    />
    <Box x={54} y={345} width={266} header="App queries" title="Postgres" subtitle="primary" />
    <Box
      x={398}
      y={345}
      width={266}
      header="Live queries"
      title="Live query engine"
      subtitle="replica · updates on write"
    />
    <Box x={738} y={345} width={270} header="Serves reads" title="Pageserver" subtitle="(NVMe)" />
    <Box
      x={738}
      y={476}
      width={270}
      header="Handles writes"
      title="Safekeepers"
      subtitle="(NVMe)"
    />
    <Box
      x={1058}
      y={345}
      width={232}
      height={229}
      header="Page history"
      title="Lake"
      subtitle="(Object Storage)"
    />

    <Label x={195} y={190}>
      app queries
    </Label>
    <Label x={539} y={91}>
      live results
    </Label>
    <Label x={539} y={228}>
      changed rows
    </Label>
    <Label x={338} y={392}>
      writes
    </Label>
    <Label x={683} y={377}>
      reads
    </Label>
    <Label x={680} y={508}>
      writes
    </Label>
    <Label x={881} y={454}>
      WAL
    </Label>

    <span className="absolute bottom-0 left-0 h-px w-full bg-[#797d86]" />
  </>
);

// The hotspot sits inside its card's hover zone, so moving the pointer from
// the card onto the hotspot never closes and reopens the popup.
const Hotspot = ({ item, popupId, isOpen, reduceMotion, ...handlers }) => (
  <button
    className="group absolute flex size-7 items-center justify-center outline-none"
    style={{ left: item.hotspot[0] - item.card[0] - 8, top: item.hotspot[1] - item.card[1] - 8 }}
    type="button"
    aria-label={item.label}
    aria-expanded={isOpen}
    aria-controls={popupId}
    aria-describedby={popupId}
    data-architecture-hotspot={item.id}
    {...handlers}
  >
    <span
      className={cn(
        'relative size-3 border border-[#18191b] bg-[#f99d51] group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-[#18191b]',
        isOpen && !reduceMotion && 'animate-realtime-arch-pulse'
      )}
    >
      <span
        className={cn(
          'absolute inset-0 transition-[scale,opacity,filter]',
          isOpen
            ? 'scale-25 opacity-0 blur-[1px] duration-[167ms] ease-linear'
            : 'scale-100 opacity-100 blur-[0px] duration-[167ms] ease-[cubic-bezier(0,0.2484,0,1)]',
          reduceMotion && 'duration-0'
        )}
      >
        <span className="absolute top-[4.5px] left-0.5 h-px w-1.5 bg-[#18191b]" />
        <span className="absolute top-0.5 left-[4.5px] h-1.5 w-px bg-[#18191b]" />
      </span>
      <span
        className={cn(
          'absolute top-0.5 left-0.5 size-1.5 bg-[#18191b] transition-[scale,opacity]',
          isOpen
            ? 'scale-100 opacity-100 duration-[167ms] ease-[cubic-bezier(0.42,0,0,1)]'
            : 'scale-25 opacity-0 duration-0',
          reduceMotion && 'duration-0'
        )}
      />
    </span>
  </button>
);

Hotspot.propTypes = {
  item: PropTypes.shape({
    id: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    hotspot: PropTypes.arrayOf(PropTypes.number).isRequired,
    card: PropTypes.arrayOf(PropTypes.number).isRequired,
  }).isRequired,
  popupId: PropTypes.string.isRequired,
  isOpen: PropTypes.bool.isRequired,
  reduceMotion: PropTypes.bool.isRequired,
};

const isMouse = (event) => event.pointerType === 'mouse';

// Where the segment from (x1, y1) to (x2, y2) enters the rectangle, as a
// fraction of the segment (Liang–Barsky). 1 if it never enters from outside.
const entryAt = (x1, y1, x2, y2, left, top, width, height) => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let enter = 0;
  let exit = 1;
  const edges = [
    [-dx, x1 - left],
    [dx, left + width - x1],
    [-dy, y1 - top],
    [dy, top + height - y1],
  ];
  for (let i = 0; i < edges.length; i += 1) {
    const [p, q] = edges[i];
    if (p === 0) {
      if (q < 0) return 1;
    } else {
      const r = q / p;
      if (p < 0) enter = Math.max(enter, r);
      else exit = Math.min(exit, r);
    }
  }
  return enter > 0 && enter <= exit ? enter : 1;
};

// The open popup leans toward the cursor, as on the homepage (its Rive popups
// follow the pointer through a weak translation constraint): 3 % of the
// distance, at most 12 px, smoothed so it eases in and out.
const FOLLOW = 0.03;
const FOLLOW_MAX = 12;
const FOLLOW_SMOOTHING = 0.12;
const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

const ArchitectureDiagram = () => {
  const scrollerRef = useRef(null);
  const figureRef = useRef(null);
  const activeRef = useRef(null);
  const sourceRef = useRef(null);
  const nextRef = useRef(0);
  const hasPlayedRef = useRef(false);
  const pointerRef = useRef(null);

  const [active, setActive] = useState(null);
  const [source, setSource] = useState(null);
  const [runs, setRuns] = useState(() => ITEMS.map(() => 0));
  const [placements, setPlacements] = useState({});
  const [isHovering, setIsHovering] = useState(false);

  const reduceMotion = useMedia('(prefers-reduced-motion: reduce)', false);
  const { ref: inViewRef, inView } = useInView({ threshold: 0.3 });

  const setFigureRef = useCallback(
    (node) => {
      figureRef.current = node;
      inViewRef(node);
    },
    [inViewRef]
  );

  // Place the popup next to its hotspot as in Figma, then keep it inside the visible
  // area. On phones the diagram scrolls sideways, so popups sit next to their
  // hotspot inside the visible part of the diagram instead.
  const getPlacement = useCallback((index) => {
    const figure = figureRef.current;
    const scroller = scrollerRef.current;
    if (!figure || !scroller) return null;

    const item = ITEMS[index];
    const rect = figure.getBoundingClientRect();
    const scale = rect.width / STAGE_WIDTH;
    const isCompact = window.matchMedia(COMPACT_QUERY).matches;
    const view = scroller.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const margin = isCompact ? COMPACT_MARGIN : VIEWPORT_MARGIN;
    // On desktop popups may extend past the diagram up to the viewport edge,
    // as in Figma; on phones they stay inside the visible part of the scroller.
    const left = isCompact ? Math.max(view.left, 0) : 0;
    const right = isCompact ? Math.min(view.right, viewportWidth) : viewportWidth;
    const minX = left + margin - rect.left;
    const maxX = right - margin - POPUP_WIDTH - rect.left;

    let x = (item.hotspot[0] + item.popupOffset[0]) * scale;
    let y = (item.hotspot[1] + item.popupOffset[1]) * scale;

    if (isCompact) {
      const hotspotX = (item.hotspot[0] + 6) * scale;
      const hotspotY = (item.hotspot[1] + 6) * scale;
      x = hotspotX + 24 <= maxX ? hotspotX + 24 : hotspotX - 24 - POPUP_WIDTH;
      y = clamp(
        hotspotY - POPUP_HEIGHT / 2,
        COMPACT_MARGIN,
        rect.height - COMPACT_MARGIN - POPUP_HEIGHT
      );
    }

    x = clamp(x, minX, maxX);

    // The line aims at the anchor but stops where it meets the card's edge.
    const startX = (item.hotspot[0] + 6) * scale;
    const startY = (item.hotspot[1] + 6) * scale;
    const anchorX = x + item.anchor[0];
    const anchorY = y + item.anchor[1];
    const edge = entryAt(startX, startY, anchorX, anchorY, x, y, POPUP_WIDTH, POPUP_HEIGHT);

    return {
      x,
      y,
      scale,
      lineEnd: [
        (startX + (anchorX - startX) * edge) / scale,
        (startY + (anchorY - startY) * edge) / scale,
      ],
    };
  }, []);

  // Each popup keeps its last position, so it fades out where it was.
  const place = useCallback(
    (index) => {
      const next = getPlacement(index);
      if (next) setPlacements((current) => ({ ...current, [index]: next }));
    },
    [getPlacement]
  );

  const openItem = useCallback(
    (index, nextSource) => {
      if (activeRef.current !== index) {
        setRuns((current) => current.map((run, i) => (i === index ? run + 1 : run)));
      }
      activeRef.current = index;
      sourceRef.current = nextSource;
      setActive(index);
      setSource(nextSource);
      place(index);
    },
    [place]
  );

  const closeItem = useCallback((index = activeRef.current) => {
    if (index === null || activeRef.current !== index) return;
    activeRef.current = null;
    sourceRef.current = null;
    setActive(null);
    setSource(null);
  }, []);

  // Autoplay, as on the homepage: each popup stays open for 5 s with a 0.5 s
  // gap between them. Hovering the diagram, opening a popup by tap or keyboard,
  // or scrolling away pauses it; it resumes 1 s after the pointer leaves.
  const isPaused = !inView || isHovering || reduceMotion || source === 'pin' || source === 'focus';

  useEffect(() => {
    if (isPaused) return undefined;

    let timer;
    let index;
    const show = () => {
      index = nextRef.current;
      nextRef.current = (index + 1) % ITEMS.length;
      hasPlayedRef.current = true;
      openItem(index, 'auto');

      timer = setTimeout(hide, TIMING.autoHold);
    };
    const hide = () => {
      closeItem(index);
      timer = setTimeout(show, TIMING.autoGap);
    };
    timer = setTimeout(show, hasPlayedRef.current ? TIMING.resumeDelay : TIMING.firstDelay);

    return () => {
      clearTimeout(timer);
      if (sourceRef.current === 'auto') closeItem();
    };
  }, [isPaused, openItem, closeItem]);

  // Keep the open popup in place when the layout changes.
  useEffect(() => {
    const figure = figureRef.current;
    const scroller = scrollerRef.current;
    if (!figure || !scroller) return undefined;

    const update = () => {
      if (activeRef.current !== null) place(activeRef.current);
    };
    const observer = new ResizeObserver(update);
    observer.observe(figure);
    scroller.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [place]);

  const activePopupPlacement = active === null ? null : placements[active];
  useEffect(() => {
    if (active === null || !activePopupPlacement || reduceMotion) return undefined;
    const popup = figureRef.current?.querySelector(
      `[data-architecture-popup="${ITEMS[active].id}"]`
    );
    if (!popup) return undefined;
    // The line's end sits on the card's edge, so it moves with the card.
    const line = figureRef.current.querySelector('[data-architecture-line]');
    const [endX, endY] = activePopupPlacement.lineEnd;

    const centerX = activePopupPlacement.x + POPUP_WIDTH / 2;
    const centerY = activePopupPlacement.y + POPUP_HEIGHT / 2;
    const offset = { x: 0, y: 0 };
    popup.style.translate = '0px 0px';
    let frame;
    const tick = () => {
      const pointer = pointerRef.current;
      const targetX = pointer ? clamp((pointer.x - centerX) * FOLLOW, -FOLLOW_MAX, FOLLOW_MAX) : 0;
      const targetY = pointer ? clamp((pointer.y - centerY) * FOLLOW, -FOLLOW_MAX, FOLLOW_MAX) : 0;
      offset.x += (targetX - offset.x) * FOLLOW_SMOOTHING;
      offset.y += (targetY - offset.y) * FOLLOW_SMOOTHING;
      popup.style.translate = `${offset.x.toFixed(2)}px ${offset.y.toFixed(2)}px`;
      if (line) {
        line.setAttribute('x2', (endX + offset.x / activePopupPlacement.scale).toFixed(2));
        line.setAttribute('y2', (endY + offset.y / activePopupPlacement.scale).toFixed(2));
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [active, activePopupPlacement, reduceMotion]);

  // A popup opened by tap stays open until the next tap elsewhere.
  useEffect(() => {
    if (source !== 'pin') return undefined;

    const handlePointerDown = (event) => {
      if (!event.target.closest('[data-architecture-card]')) closeItem();
    };
    document.addEventListener('pointerdown', handlePointerDown);

    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [source, closeItem]);

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') closeItem();
  };

  const activeItem = active === null ? null : ITEMS[active];
  const activePlacement = active === null ? null : placements[active];

  // Tablets scroll a fixed-width stage. Phones fit the whole stage to the
  // container width and drop the hotspots, which get too small to tap there.
  return (
    <div
      className="@container md:-mx-5 md:overflow-x-auto md:overscroll-x-contain md:px-5 sm:mx-0 sm:overflow-visible sm:px-0"
      ref={scrollerRef}
    >
      <figure
        className="relative aspect-[1344/637] w-full [--s:tan(atan2(100cqw,1344px))] md:w-[833px] md:[--s:0.62] sm:w-full sm:[--s:tan(atan2(100cqw,1344px))]"
        ref={setFigureRef}
        aria-label={ARIA_LABEL}
        data-realtime-architecture
        onPointerEnter={(event) => isMouse(event) && setIsHovering(true)}
        onPointerMove={(event) => {
          if (!isMouse(event)) return;
          const rect = event.currentTarget.getBoundingClientRect();
          pointerRef.current = { x: event.clientX - rect.left, y: event.clientY - rect.top };
        }}
        onPointerLeave={(event) => {
          if (!isMouse(event)) return;
          pointerRef.current = null;
          setIsHovering(false);
        }}
        onKeyDown={handleKeyDown}
      >
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, transform: 'scale(var(--s))' }}
        >
          <Diagram />

          {activeItem && activePlacement && (
            <svg
              className="pointer-events-none absolute inset-0 z-10 overflow-visible sm:hidden"
              width={STAGE_WIDTH}
              height={STAGE_HEIGHT}
              aria-hidden
            >
              <line
                className={cn(!reduceMotion && 'animate-realtime-arch-line')}
                x1={activeItem.hotspot[0] + 6}
                y1={activeItem.hotspot[1] + 6}
                x2={activePlacement.lineEnd[0]}
                y2={activePlacement.lineEnd[1]}
                stroke="#18191b"
                pathLength={1}
                data-architecture-line
                strokeDasharray="1"
                key={`${active}-${runs[active]}`}
              />
            </svg>
          )}

          {ITEMS.map((item, index) => (
            // The whole card opens the popup for pointer users. Keyboard and
            // screen reader users reach the same popup through the hotspot
            // button inside, whose Enter press bubbles up to this click handler.
            <div
              className="absolute z-20 cursor-pointer sm:hidden"
              style={{
                left: item.card[0],
                top: item.card[1],
                width: item.card[2],
                height: item.card[3],
              }}
              data-architecture-card={item.id}
              key={item.id}
              onPointerEnter={(event) => isMouse(event) && openItem(index, 'hover')}
              onPointerLeave={(event) => isMouse(event) && closeItem(index)}
              onClick={(event) => {
                if (event.nativeEvent.pointerType === 'mouse') return;
                if (active === index && source === 'pin') closeItem(index);
                else openItem(index, 'pin');
              }}
            >
              <Hotspot
                item={item}
                popupId={`realtime-architecture-${item.id}`}
                isOpen={active === index}
                reduceMotion={reduceMotion}
                onFocus={(event) => {
                  if (event.currentTarget.matches(':focus-visible')) openItem(index, 'focus');
                }}
                onBlur={() => closeItem(index)}
              />
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-0 z-30 sm:hidden">
          {ITEMS.map((item, index) => (
            <ArchitecturePopup
              id={`realtime-architecture-${item.id}`}
              item={item}
              isOpen={active === index}
              run={runs[index]}
              position={placements[index] ?? { x: 0, y: 0 }}
              reduceMotion={reduceMotion}
              key={item.id}
            />
          ))}
        </div>
      </figure>
    </div>
  );
};

export default ArchitectureDiagram;
