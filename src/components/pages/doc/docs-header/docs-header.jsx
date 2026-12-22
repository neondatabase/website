'use client';

import PropTypes from 'prop-types';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';

import InkeepTrigger from 'components/shared/inkeep-trigger';
import Link from 'components/shared/link';
import LINKS from 'constants/links';
import { cn } from 'utils/cn';
import { getDocsHeaderLanes } from 'utils/get-docs-nav-href';
import getVisibleLaneCount from 'utils/get-visible-lane-count';

import DocsNavigation from '../docs-navigation';

import DocsHeaderMenu from './docs-header-menu';
import LogoDivider from './images/logo-divider.inline.svg';
import LogoLightIcon from './images/neon-logo.inline.svg';

// Lanes that don't fit between the lockup and the right cluster move into a More
// lane, last lane first. Overflowed lanes stay mounted (out of the flow) so they
// can be re-measured as the bar widens. The list's width comes from its flex
// parent, not its content, so showing or hiding lanes doesn't resize it.
const useLaneOverflow = (navRef, lanes) => {
  const [state, setState] = useState({ isMeasured: false, visibleCount: null });

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return undefined;

    const update = () => {
      const laneWidths = Array.from(nav.querySelectorAll(':scope > [data-docs-lane]')).map(
        (lane) => lane.getBoundingClientRect().width
      );
      const more = nav.querySelector(':scope > [data-docs-lane-more]');
      const gap = parseFloat(getComputedStyle(nav).columnGap) || 0;
      const visibleCount = getVisibleLaneCount(
        laneWidths,
        gap,
        more?.getBoundingClientRect().width ?? 0,
        nav.getBoundingClientRect().width
      );

      setState((prev) =>
        prev.isMeasured && prev.visibleCount === visibleCount
          ? prev
          : { isMeasured: true, visibleCount }
      );
    };

    update();
    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(nav);
    document.fonts?.ready.then(update);

    return () => resizeObserver.disconnect();
  }, [navRef, lanes]);

  return state;
};

const DocsHeader = ({ customType = null, docPageType = null, basePath, navigation }) => {
  const lanes = useMemo(() => getDocsHeaderLanes(navigation), [navigation]);
  const navRef = useRef(null);
  const { isMeasured, visibleCount } = useLaneOverflow(navRef, lanes);
  const isCollapsed = visibleCount === -1;

  return (
    <div
      className={cn(
        'relative flex h-full w-full items-center bg-white dark:bg-black-pure',
        'after:absolute after:right-0 after:bottom-0 after:left-0 after:h-px after:bg-gray-new-90 dark:after:bg-gray-new-20 lg:after:hidden'
      )}
    >
      {/* Below lg the shared mobile menu overlays its search + burger on the right. */}
      <div className="relative z-10 flex h-full w-full items-stretch gap-x-7 px-8 lg:pr-28 md:pl-5 sm:pr-24">
        {/* The 189px lockup and 28px gap align the first lane with the Figma header. */}
        <Link
          className="flex w-[189px] shrink-0 items-center gap-x-3.5 lg:w-auto lg:min-w-0 lg:shrink"
          to={customType?.link || LINKS.docs}
        >
          <LogoLightIcon
            className="shrink-0 dark:[&_path:first-child]:fill-green-52 dark:[&_path:last-child]:fill-white"
            aria-label="Neon"
          />
          <LogoDivider className="shrink-0 dark:[&_[stroke]]:stroke-gray-new-20" aria-hidden />
          <span
            className={cn(
              'mt-px min-w-0 truncate text-[15px] leading-none font-semibold tracking-normal text-[#157A55] uppercase dark:text-green-52',
              // Long section labels (PostgreSQL Tutorial) step down on phones.
              customType?.title && 'md:text-[13px] md:tracking-[0.01em]'
            )}
          >
            {customType?.title || 'Docs'}
          </span>
        </Link>
        <nav className="flex min-w-0 flex-1 lg:hidden" aria-label="Docs sections">
          <DocsNavigation
            className={cn(
              'min-w-0 flex-1',
              (!isMeasured || isCollapsed) && 'overflow-hidden',
              isCollapsed && 'invisible'
            )}
            navigation={lanes}
            basePath={basePath}
            visibleCount={isCollapsed ? null : visibleCount}
            ref={navRef}
            aria-hidden={isCollapsed || undefined}
          />
        </nav>
        <div className="flex shrink-0 items-center gap-x-2 lg:hidden">
          <InkeepTrigger docPageType={docPageType} isDocsHeader />
          <span className="mx-1 h-5 w-px bg-gray-new-85 dark:bg-gray-new-20" aria-hidden="true" />
          <Link
            className="flex h-9 items-center px-2 text-[15px] leading-none whitespace-nowrap text-gray-new-20 transition-colors duration-200 hover:text-black-new dark:text-gray-new-80 dark:hover:text-white"
            data-test="header-login"
            to={LINKS.login}
            tagName="Header"
          >
            Log in
          </Link>
          <Link
            className="flex h-9 items-center rounded-full bg-black-new px-4 text-[15px] leading-none font-medium whitespace-nowrap text-white transition-colors duration-200 hover:bg-gray-new-20 dark:bg-white dark:text-black-new dark:hover:bg-gray-new-90"
            data-test="header-signup"
            to={LINKS.signup}
            tagName="Header"
          >
            Sign up
          </Link>
          <span className="mx-1 h-5 w-px bg-gray-new-85 dark:bg-gray-new-20" aria-hidden="true" />
          <DocsHeaderMenu lanes={lanes} basePath={basePath} isNavCollapsed={isCollapsed} />
        </div>
      </div>
    </div>
  );
};

DocsHeader.propTypes = {
  docPageType: PropTypes.string,
  customType: PropTypes.shape({
    title: PropTypes.string,
    link: PropTypes.string,
  }),
  basePath: PropTypes.string.isRequired,
  navigation: PropTypes.array.isRequired,
};

export default DocsHeader;
