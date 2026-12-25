'use client';

import PropTypes from 'prop-types';
import { useSyncExternalStore } from 'react';

import DocsHeaderSearchIcon from 'icons/docs/header/search.inline.svg';
import SearchIcon from 'icons/search.inline.svg';
import { cn } from 'utils/cn';

import { useCommandPalette } from './command-palette-provider';

const SOURCE_BY_VARIANT = {
  marketing: 'header',
  docs: 'docs',
  mobile: 'mobile',
  notFound: '404',
};

const KEY_SHORTCUTS = 'Meta+K Control+K';

const isApplePlatform = () => {
  const platform = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform);
};

const subscribe = () => () => {};

// The server can't know the visitor's platform, so it renders no label and
// hydration uses the same empty snapshot. React then re-renders with ⌘K or
// Ctrl K, which keeps the server and client HTML identical.
const useShortcutLabel = () =>
  useSyncExternalStore(
    subscribe,
    () => (isApplePlatform() ? '⌘K' : 'Ctrl K'),
    () => null
  );

const ShortcutHint = ({ className }) => {
  const label = useShortcutLabel();

  return (
    <kbd
      className={cn(
        'inline-flex min-w-[30px] items-center justify-center font-sans whitespace-nowrap',
        !label && 'invisible',
        className
      )}
      aria-hidden="true"
    >
      {label ?? '⌘K'}
    </kbd>
  );
};

ShortcutHint.propTypes = {
  className: PropTypes.string,
};

const CommandPaletteTrigger = ({
  variant = 'marketing',
  className = null,
  defaultCategories,
  categoryOptions,
  onAskAi,
  hideAskAi,
}) => {
  const { open, prefetch } = useCommandPalette();

  const handleClick = () =>
    open({
      source: SOURCE_BY_VARIANT[variant],
      ...(defaultCategories && { defaultCategories }),
      ...(categoryOptions && { categoryOptions }),
      ...(onAskAi && { onAskAi }),
      ...(hideAskAi && { hideAskAi }),
    });

  const sharedProps = {
    type: 'button',
    'aria-keyshortcuts': KEY_SHORTCUTS,
    onClick: handleClick,
    onPointerEnter: prefetch,
    onFocus: prefetch,
  };

  if (variant === 'docs') {
    // Same look as the docs header field it replaces. The docs tests select
    // docs-search-trigger on the button, so the shared selector goes on a wrapper.
    return (
      <div className="flex" data-test="command-palette-trigger">
        <button
          className={cn(
            'flex h-9 w-60 items-center gap-x-2.5 rounded-none border border-gray-new-85 bg-gray-new-98 pr-2.5 pl-3 text-[#6B6F77] transition-colors duration-200 hover:border-gray-new-70',
            'dark:border-gray-new-20 dark:bg-black-new dark:text-gray-new-60 dark:hover:border-gray-new-30',
            className
          )}
          data-test="docs-search-trigger"
          aria-label="Search"
          title="Search or ask AI"
          {...sharedProps}
        >
          <DocsHeaderSearchIcon
            aria-hidden="true"
            className="shrink-0 dark:[&_[fill]]:fill-gray-new-60"
          />
          <span className="flex-1 text-left text-sm leading-none whitespace-nowrap">Search...</span>
          <ShortcutHint className="rounded-none border border-gray-new-85 px-[5px] py-px text-xs leading-normal dark:border-gray-new-20" />
        </button>
      </div>
    );
  }

  if (variant === 'notFound') {
    return (
      <div
        className={cn('relative flex items-center', className)}
        data-test="command-palette-trigger"
      >
        <button
          className={cn(
            'flex h-14 w-full max-w-[488px] items-center justify-between rounded-full border-2 border-gray-new-80 bg-gray-new-98 px-6 transition-colors duration-200 hover:border-gray-new-70',
            'dark:border-gray-new-20 dark:bg-black-new dark:hover:border-gray-new-30'
          )}
          data-test="docs-search-trigger"
          aria-label="Search for another page"
          {...sharedProps}
        >
          <span className="flex items-center gap-x-2.5">
            <SearchIcon
              aria-hidden="true"
              className="size-5 text-gray-new-30 dark:text-gray-new-70"
            />
            <span className="text-xl leading-none tracking-tight text-gray-new-40 dark:text-gray-new-60 lg:text-lg md:text-base">
              Search for another page...
            </span>
          </span>
          <ShortcutHint className="h-[22px] border border-gray-new-80 px-1.5 py-1 text-sm leading-none font-medium tracking-extra-tight text-gray-new-50 dark:border-gray-new-20 lg:hidden" />
        </button>
      </div>
    );
  }

  if (variant === 'mobile') {
    // Sits next to the burger, so it matches the burger's 32px box and color.
    return (
      <button
        className={cn(
          'flex size-8 shrink-0 items-center justify-center text-black-pure dark:text-white',
          className
        )}
        data-test="command-palette-trigger"
        aria-label="Search Neon"
        {...sharedProps}
      >
        <SearchIcon aria-hidden="true" className="size-6" />
      </button>
    );
  }

  // Marketing header: a field-like button that drops its label and shortcut
  // below 1280px (xl) so the nav keeps its spacing, and stays an icon button
  // until the mobile menu takes over below 1024px.
  return (
    <button
      className={cn(
        'group flex h-9 shrink-0 items-center gap-x-2 rounded-full border border-gray-new-85 bg-black-pure/[0.02] pr-1.5 pl-3 text-gray-new-40 transition-colors duration-200 hover:border-gray-new-60 hover:text-black-pure',
        'dark:border-gray-new-20 dark:bg-white/[0.02] dark:text-gray-new-60 dark:hover:border-gray-new-40 dark:hover:text-white',
        'xl:w-9 xl:justify-center xl:px-0',
        className
      )}
      data-test="command-palette-trigger"
      aria-label="Search Neon"
      title="Search Neon"
      {...sharedProps}
    >
      <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="text-sm leading-none tracking-extra-tight whitespace-nowrap xl:hidden">
        Search
      </span>
      <ShortcutHint className="ml-3 h-6 rounded-full border border-gray-new-85 px-2 text-xs leading-none tracking-extra-tight text-gray-new-50 dark:border-gray-new-20 dark:text-gray-new-50 xl:hidden" />
    </button>
  );
};

CommandPaletteTrigger.propTypes = {
  variant: PropTypes.oneOf(['marketing', 'docs', 'mobile', 'notFound']),
  className: PropTypes.string,
  defaultCategories: PropTypes.arrayOf(PropTypes.string),
  categoryOptions: PropTypes.arrayOf(PropTypes.string),
  onAskAi: PropTypes.func,
  hideAskAi: PropTypes.bool,
};

export default CommandPaletteTrigger;
