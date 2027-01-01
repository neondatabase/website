import { usePathname } from 'next/navigation';
import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';

import Link from 'components/shared/link';
import { cn } from 'utils/cn';
import getDocsNavHref from 'utils/get-docs-nav-href';
import normalizeDocNavigationPath from 'utils/normalize-doc-navigation-path';

import ChevronIcon from '../../docs-header/images/chevron-down.inline.svg';
import Icon from '../../menu/icon';

const isActiveItem = (slug, items, subnav, currentSlug) => {
  if (slug === currentSlug) return true;

  const findActiveInItems = (items) =>
    items?.reduce((found, item) => {
      if (found) return true;
      if (item.slug === currentSlug) return true;
      if (item.items) return findActiveInItems(item.items);
      return false;
    }, false) || false;

  if ((items && findActiveInItems(items)) || (subnav && findActiveInItems(subnav))) {
    return true;
  }

  return false;
};

const SubItem = ({ icon, title, slug, basePath, onClick }) => {
  const docSlug = `${basePath}${slug}`;
  const websiteSlug = slug?.startsWith('/') ? slug : null;
  const externalSlug = slug?.startsWith('http') ? slug : null;

  return (
    <Link
      className={cn(
        'flex items-center gap-2 rounded-sm leading-none tracking-tight transition-colors duration-200',
        'text-gray-new-30 hover:text-black-new dark:text-gray-new-70 dark:hover:text-white'
      )}
      to={externalSlug || websiteSlug || docSlug}
      size="2xs"
      onClick={onClick}
      isExternal={externalSlug}
      icon={externalSlug && 'external'}
    >
      {icon && <Icon title={icon} className="size-4.5 shrink-0" />}
      {title}
    </Link>
  );
};

SubItem.propTypes = {
  icon: PropTypes.string,
  title: PropTypes.string.isRequired,
  slug: PropTypes.string.isRequired,
  basePath: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
};

const Item = ({
  nav: title,
  slug,
  icon,
  subnav,
  items,
  basePath,
  activeItems,
  setActiveItems,
  isMore = false,
  isOverflowed = false,
  panelClassName = null,
}) => {
  const LinkTag = slug ? Link : 'button';
  const isTutorials = slug === 'https://neon.com/postgresql/tutorial';
  const isExternalSlug = slug?.startsWith('http');
  const pathname = usePathname();
  const currentSlug = normalizeDocNavigationPath(pathname.replace(basePath, ''));
  const laneRef = useRef(null);
  const previousPathname = useRef(pathname);

  const [isActive, setIsActive] = useState(false);
  const [isPanelSuppressed, setIsPanelSuppressed] = useState(false);

  const suppressOnPointerClick = (event) => {
    if (event.detail > 0) setIsPanelSuppressed(true);
  };

  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;

    const focusedElement = document.activeElement;
    if (focusedElement instanceof HTMLElement && laneRef.current?.contains(focusedElement)) {
      focusedElement.blur();
    }
  }, [pathname]);

  // Lanes without a slug (the More lane) are tracked by their label.
  const activeKey = slug ?? `nav:${title}`;

  useEffect(() => {
    // An overflowed lane is represented by the More lane, which highlights instead.
    const isActiveState = !isOverflowed && isActiveItem(slug, items, subnav, currentSlug);
    setIsActive(isActiveState);

    if (isActiveState) {
      setActiveItems((prev) => [...prev, activeKey]);
    }
  }, [slug, items, currentSlug, subnav, setActiveItems, isOverflowed, activeKey]);

  const href = getDocsNavHref(slug, basePath);

  // Highlight only the last found active item
  const isLastActive = isActive && activeItems.at(-1) === activeKey;

  return (
    <li
      ref={subnav ? laneRef : null}
      onMouseLeave={subnav ? () => setIsPanelSuppressed(false) : undefined}
      // The header measures lanes by these markers. An overflowed lane leaves the
      // flow but stays mounted, so its width can still be read when the bar widens.
      {...(isMore ? { 'data-docs-lane-more': '' } : { 'data-docs-lane': '' })}
      {...(isOverflowed && { inert: true, 'aria-hidden': true })}
      className={cn(
        'relative hover:z-10',
        isOverflowed && 'pointer-events-none invisible absolute top-0 left-0 h-full',
        subnav && 'group',
        isTutorials &&
          "flex items-center pl-6 before:absolute before:top-1/2 before:left-0 before:h-[18px] before:w-px before:-translate-y-1/2 before:bg-gray-new-90 before:content-[''] dark:before:bg-gray-new-15"
      )}
    >
      <LinkTag
        className={cn(
          'relative flex h-full items-center gap-1',
          'rounded-sm text-[15px] leading-snug tracking-extra-tight whitespace-nowrap',
          'transition-colors duration-200',
          'group-hover:text-black-new hover:text-black-new',
          'after:absolute after:inset-x-0 after:bottom-0 after:h-px after:w-full after:bg-gray-new-40 after:opacity-0 after:transition-opacity after:duration-300',
          'dark:group-hover:text-white dark:after:bg-white dark:hover:text-white',
          isLastActive
            ? 'text-black-new after:opacity-100 dark:text-white'
            : 'text-gray-new-30 dark:text-gray-new-70'
        )}
        to={href || undefined}
        {...(subnav && slug && { onClick: suppressOnPointerClick })}
        {...(isExternalSlug && { isExternal: true })}
      >
        {isTutorials && icon && (
          <Icon title={icon} className="mr-1.5 size-4 shrink-0 text-primary-2" />
        )}
        {title}
        {subnav && (
          <ChevronIcon
            className={cn(
              'transition-transform duration-200 group-hover:text-black-new dark:group-hover:text-white',
              !isPanelSuppressed && 'group-hover:-rotate-180',
              isLastActive
                ? 'text-black-new dark:text-white'
                : 'text-gray-new-50 dark:text-gray-new-70'
            )}
          />
        )}
      </LinkTag>
      {subnav && (
        <div
          className={cn(
            'absolute top-[90%] -left-5 z-10',
            'pointer-events-none opacity-0',
            'origin-top-left transform-[rotateX(-12deg)_scale(0.9)] transition-[opacity,transform] duration-200',
            !isPanelSuppressed &&
              'group-hover:pointer-events-auto group-hover:visible group-hover:transform-none group-hover:opacity-100',
            'group-has-focus-visible:pointer-events-auto group-has-focus-visible:visible group-has-focus-visible:transform-none group-has-focus-visible:opacity-100'
          )}
        >
          <ul
            className={cn(
              'relative flex w-max min-w-40 flex-col gap-4 border p-4',
              'border-gray-new-94 bg-white shadow-[0px_14px_20px_0px_rgba(0,0,0,.1)]',
              'dark:border-gray-new-15 dark:bg-black-new dark:shadow-[0px_14px_20px_0px_rgba(0,0,0,.5)]',
              panelClassName
            )}
          >
            {subnav.map((item, index) => (
              <li className={cn(item.section && 'mt-2 first:mt-0')} key={index}>
                {item.section ? (
                  <>
                    <span className="mb-3.5 block text-xs leading-none tracking-tight text-gray-new-50 uppercase">
                      {item.title || item.section}
                    </span>
                    <ul className="flex flex-col gap-4">
                      {item.items.map((item, index) => (
                        <li key={index}>
                          <SubItem {...item} basePath={basePath} onClick={suppressOnPointerClick} />
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <SubItem {...item} basePath={basePath} onClick={suppressOnPointerClick} />
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
};

Item.propTypes = {
  nav: PropTypes.string.isRequired,
  slug: PropTypes.string.isRequired,
  icon: PropTypes.string,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string.isRequired,
      slug: PropTypes.string.isRequired,
    })
  ),
  subnav: PropTypes.arrayOf(
    PropTypes.shape({
      title: PropTypes.string.isRequired,
      slug: PropTypes.string.isRequired,
    })
  ),
  basePath: PropTypes.string.isRequired,
  activeItems: PropTypes.arrayOf(PropTypes.string),
  setActiveItems: PropTypes.func.isRequired,
  isMore: PropTypes.bool,
  isOverflowed: PropTypes.bool,
  panelClassName: PropTypes.string,
};

export default Item;
