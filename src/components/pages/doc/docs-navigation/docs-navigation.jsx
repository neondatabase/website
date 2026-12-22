'use client';

import PropTypes from 'prop-types';
import { forwardRef, useMemo, useState } from 'react';

import { cn } from 'utils/cn';

import Item from './item';

// Each overflowed lane becomes a labeled group in the More panel. A lane with a
// dropdown lists its entries; sections inside it (Resources) flatten into the
// group so the panel stays two levels deep. A lane without one is a plain link.
const getMoreSubnav = (lanes) =>
  lanes.map(({ nav, slug, subnav, items }) =>
    subnav
      ? { section: nav, items: subnav.flatMap((entry) => (entry.section ? entry.items : [entry])) }
      : { title: nav, slug, items }
  );

const DocsNavigation = forwardRef(
  ({ className = null, navigation, basePath, visibleCount = null, ...props }, ref) => {
    const [activeItems, setActiveItems] = useState([]);
    const lanes = navigation || [];
    const shownCount = visibleCount ?? lanes.length;
    const hasOverflow = shownCount < lanes.length;
    const moreSubnav = useMemo(
      () => getMoreSubnav((navigation || []).slice(shownCount)),
      [navigation, shownCount]
    );

    return (
      <ul
        className={cn('relative no-scrollbars flex size-full gap-x-6', className)}
        ref={ref}
        {...props}
      >
        {lanes.map((item, index) => (
          <Item
            key={index}
            {...item}
            basePath={basePath}
            activeItems={activeItems}
            setActiveItems={setActiveItems}
            isOverflowed={index >= shownCount}
          />
        ))}
        {/* Always mounted so the header can measure it before any lane overflows. */}
        <Item
          nav="More"
          subnav={moreSubnav}
          basePath={basePath}
          activeItems={activeItems}
          setActiveItems={setActiveItems}
          panelClassName="max-h-[calc(100vh-120px)] overflow-y-auto"
          isOverflowed={!hasOverflow}
          isMore
        />
      </ul>
    );
  }
);

DocsNavigation.displayName = 'DocsNavigation';

DocsNavigation.propTypes = {
  className: PropTypes.string,
  navigation: PropTypes.array.isRequired,
  basePath: PropTypes.string.isRequired,
  visibleCount: PropTypes.number,
};

export default DocsNavigation;
