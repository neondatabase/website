import React from 'react';

import { cn } from 'utils/cn';
import getHeadingId, { stripCustomId } from 'utils/get-heading-id';

import HashIcon from './images/hash.inline.svg';

const TOC_ONLY_PATTERN = /\s*\[toc-only\]\s*$/i;

const extractText = (children) => {
  if (typeof children === 'string') {
    return children;
  }

  if (typeof children === 'object' && children.props) {
    return extractText(children.props.children);
  }

  if (Array.isArray(children)) {
    return children.reduce((acc, child) => {
      if (typeof child === 'string') {
        return acc + child;
      }
      return acc + extractText(child.props.children);
    }, '');
  }

  return '';
};

const hasTocOnlyMarker = (text) => TOC_ONLY_PATTERN.test(text);

const AnchorHeading = (Tag) => {
  // `id` is set by the remark-unique-tab-heading-ids plugin when a heading inside
  // a tab panel would otherwise duplicate an id already used on the page.
  // eslint-disable-next-line react/prop-types
  const Component = ({ children, className = null, id: idProp = null }) => {
    const text = extractText(children);

    if (hasTocOnlyMarker(text)) {
      return null;
    }

    const cleanText = stripCustomId(text);
    const id = idProp || getHeadingId(text);

    // Remove the custom ID from children if it exists
    const cleanedChildren = React.Children.map(children, (child) => {
      if (typeof child === 'string') {
        return stripCustomId(child);
      }
      return child;
    });

    return (
      <Tag
        id={id}
        className={cn(
          'anchor-heading group relative w-fit scroll-mt-20 leading-tight font-medium lg:scroll-mt-5',
          Tag === 'h2' ? 'tracking-tighter' : 'tracking-extra-tight',
          className
        )}
      >
        <span>{cleanedChildren}</span>
        <a
          className="rounded-full px-2 no-underline opacity-0 transition-opacity duration-200 group-hover:opacity-100 hover:border-none hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-offset-0 sm:hidden"
          href={`#${id}`}
          aria-label={`Link to ${cleanText}`}
        >
          <HashIcon
            className={cn('inline text-green-44 dark:text-green-52', {
              'w-3.5': Tag === 'h2',
              'w-3': Tag === 'h3',
            })}
          />
        </a>
      </Tag>
    );
  };

  // Assign a displayName for parsing headings
  Component.displayName = Tag;

  return Component;
};

export default AnchorHeading;
