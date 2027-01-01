'use client';

import PropTypes from 'prop-types';

import DocsHeaderSearchIcon from 'icons/docs/header/search.inline.svg';
import SearchIcon from 'icons/search.inline.svg';
import { cn } from 'utils/cn';

// Keep the full 240px field through the 1024px desktop header. On smaller
// screens the shared mobile menu renders its own search trigger.
const DocsHeaderSearch = ({ className = null, handleClick, handlePrefetch }) => (
  <button
    className={cn(
      'flex h-9 w-60 items-center gap-x-2.5 rounded-none border border-gray-new-85 bg-gray-new-98 pr-2.5 pl-3 text-[#6B6F77] transition-colors duration-200 hover:border-gray-new-70',
      'dark:border-gray-new-20 dark:bg-black-new dark:text-gray-new-60 dark:hover:border-gray-new-30',
      className
    )}
    data-test="docs-search-trigger"
    type="button"
    aria-label="Search"
    title="Search or ask AI (⌘K)"
    aria-keyshortcuts="Meta+K Control+K"
    onClick={() => handleClick('SEARCH')}
    onPointerEnter={handlePrefetch}
    onFocus={handlePrefetch}
  >
    <DocsHeaderSearchIcon
      aria-hidden="true"
      className="shrink-0 dark:[&_[stroke]]:stroke-gray-new-60"
    />
    <span className="flex-1 text-left text-sm leading-none whitespace-nowrap">Search...</span>
    <span className="rounded-none border border-gray-new-85 px-[5px] py-px text-xs leading-normal dark:border-gray-new-20">
      ⌘K
    </span>
  </button>
);

DocsHeaderSearch.propTypes = {
  className: PropTypes.string,
  handleClick: PropTypes.func.isRequired,
  handlePrefetch: PropTypes.func,
};

const InkeepSearch = ({
  className = null,
  handleClick,
  handlePrefetch = undefined,
  isNotFoundPage = false,
  isDocsHeader = false,
  isCommandPalette = false,
}) => {
  if (isDocsHeader) {
    return (
      <DocsHeaderSearch
        className={className}
        handleClick={handleClick}
        handlePrefetch={handlePrefetch}
      />
    );
  }

  return (
    <div
      className={cn('relative flex items-center justify-between', className)}
      // With the site-wide palette on, the docs mobile icon is one of its triggers too.
      {...(isCommandPalette && { 'data-test': 'command-palette-trigger' })}
    >
      <button
        className={cn(
          'flex items-center justify-between border-gray-new-80 bg-gray-new-98 transition-colors duration-200 hover:border-gray-new-70',
          'dark:border-gray-new-20 dark:bg-black-new dark:hover:border-gray-new-30',
          isNotFoundPage
            ? 'h-14 w-full max-w-[488px] rounded-full border-2 bg-size-[20px_20px] bg-position-[left_1.5rem_center] px-6 pl-6 lg:border-2'
            : 'h-8 w-[264px] border p-1 pl-2.5 xl:w-60 lg:w-auto lg:border-none lg:bg-transparent! lg:p-0'
        )}
        data-test="docs-search-trigger"
        type="button"
        aria-label={isNotFoundPage ? 'Search for another page' : 'Search'}
        aria-keyshortcuts="Meta+K Control+K"
        onClick={() => handleClick('SEARCH')}
        onPointerEnter={handlePrefetch}
        onFocus={handlePrefetch}
      >
        <span className={cn('flex items-center', isNotFoundPage ? 'gap-x-2.5' : 'gap-x-1.5')}>
          <SearchIcon
            aria-hidden="true"
            className={cn(
              'text-gray-new-30 dark:text-gray-new-70',
              isNotFoundPage ? 'h-5 w-5' : 'size-3.5 lg:size-6 lg:text-black-new lg:dark:text-white'
            )}
          />
          <span
            className={cn(
              'leading-none tracking-tight text-gray-new-40 dark:text-gray-new-60',
              isNotFoundPage ? 'text-xl lg:text-lg md:text-base' : 'text-[13px] lg:hidden'
            )}
          >
            Search{isNotFoundPage && ' for another page'}...
          </span>
        </span>
        <span className="inline-flex h-[22px] items-center justify-center border border-gray-new-80 px-1.5 py-1 font-sans text-sm leading-none font-medium tracking-extra-tight text-gray-new-50 dark:border-gray-new-20 lg:hidden">
          ⌘K
        </span>
      </button>
    </div>
  );
};

InkeepSearch.propTypes = {
  className: PropTypes.string,
  handleClick: PropTypes.func.isRequired,
  handlePrefetch: PropTypes.func,
  isNotFoundPage: PropTypes.bool,
  isDocsHeader: PropTypes.bool,
  isCommandPalette: PropTypes.bool,
};

export default InkeepSearch;
