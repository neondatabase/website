'use client';

import NextLink from 'next/link';
import PropTypes from 'prop-types';
import { forwardRef } from 'react';

import ArrowRightIcon from 'icons/arrow-right.inline.svg';
import ExternalIcon from 'icons/external.inline.svg';
import GlossaryIcon from 'icons/glossary.inline.svg';
import { cn } from 'utils/cn';
import getDefaultPrefetch from 'utils/get-default-prefetch';
import getNodeText from 'utils/get-node-text';
import getNofollowRel from 'utils/get-nofollow-rel';
import isFileHref from 'utils/is-file-href';
import sendGtagEvent from 'utils/send-gtag-event';

const underlineCommonStyles =
  'relative cursor-pointer transition-colors duration-500 before:absolute before:-bottom-1.5 before:left-0 before:h-1.5 before:w-full before:transition-all before:duration-500 hover:before:bottom-full hover:before:opacity-0 before:pointer-events-none';

const styles = {
  base: 'inline-flex leading-none! items-center',
  size: {
    lg: 't-2xl font-semibold',
    md: 't-xl font-semibold',
    sm: 't-lg',
    xs: 't-base',
    '2xs': 't-sm',
  },
  theme: {
    black:
      'text-black transition-colors duration-200 hover:text-primary-2 dark:text-white dark:hover:text-primary-2',
    'black-no-hover': 'text-black',
    white: 'text-white transition-colors duration-200 hover:text-primary-2',
    'black-primary-1': `${underlineCommonStyles} before:bg-primary-1 hover:text-primary-1 dark:before:bg-primary-1 dark:text-white dark:hover:text-primary-1`,
    'black-secondary-3': `${underlineCommonStyles} before:bg-secondary-3 hover:text-secondary-3`,
    'black-secondary-5': `${underlineCommonStyles} before:bg-secondary-5 hover:text-secondary-5`,
    'underline-primary-1':
      'text-primary-1 border-b-2 border-primary-1 transition-colors duration-200 hover:border-transparent',
    blue: 'text-blue-80 transition-colors duration-200 hover:text-[#C6EAF1]',
    green: 'text-green-45 transition-colors duration-200 hover:text-[#00FFAA]',
    'blue-green': 'text-green-44 transition-colors duration-200 dark:text-green-52',
    'green-underlined':
      'underline decoration-green-45/40 hover:decoration-green-45/100 text-green-45 transition-colors duration-200',
    'gray-30': 'text-gray-new-30 transition-colors duration-200 hover:text-green-45',
    'white-underlined':
      'underline decoration-white/40 hover:decoration-white/100 text-white transition-colors duration-200',
    'white-dashed':
      'text-white font-normal underline decoration-dashed decoration-1 decoration-white/40 underline-offset-4 transition-colors duration-200 hover:decoration-white/70',
    'gray-50': 'text-gray-new-50 transition-colors duration-200 hover:text-green-45',
    'gray-70':
      'text-gray-new-70 dark:text-gray-new-70 transition-colors duration-200 hover:text-green-45',
    'grey-70-underlined':
      'underline underline-offset-4 decoration-gray-new-70/40 hover:decoration-gray-new-70/100 text-gray-new-70 transition-colors duration-200',
    'grey-85-underlined':
      'underline underline-offset-4 decoration-gray-new-85/40 hover:decoration-gray-new-85/100 text-gray-new-85 transition-colors duration-200',
    'gray-80': 'text-gray-new-80 transition-colors duration-200 hover:text-green-45',
    'gray-90': 'text-gray-new-90 transition-colors duration-200 hover:text-green-45',
  },
};

const icons = {
  external: ExternalIcon,
  glossary: GlossaryIcon,
};

const Link = forwardRef(
  (
    {
      className: additionalClassName = null,
      size = null,
      theme = null,
      to = null,
      withArrow = false,
      arrowClassName = null,
      icon = null,
      tagName = null,
      tagText = null,
      children,
      prefetch = undefined,
      isExternal = false,
      smoothScroll = false,
      rel = undefined,
      ...props
    },
    ref
  ) => {
    const className = cn(
      size && theme && styles.base,
      styles.size[size],
      styles.theme[theme],
      withArrow && 'group inline-flex w-fit items-center gap-1 sm:wrap-anywhere',
      icon && !withArrow && 'group inline',
      additionalClassName
    );

    const Icon = icons[icon];

    const linkRel =
      getNofollowRel(to, rel ?? (isExternal ? 'noopener noreferrer' : undefined)) ?? rel;

    const handleClick = (event) => {
      if (tagName) {
        sendGtagEvent('Link Clicked', {
          style: theme,
          text: tagText || getNodeText(children),
          tag_name: tagName,
          destination: to,
        });
      }

      if (
        !smoothScroll ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !to?.startsWith('#')
      ) {
        return;
      }

      const target = document.getElementById(decodeURIComponent(to.slice(1)));

      if (!target) return;

      event.preventDefault();
      target.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        block: 'start',
      });
      window.history.pushState(null, '', to);
    };

    const content = (
      <>
        {withArrow ? <span>{children}</span> : children}
        {withArrow && (
          <ArrowRightIcon
            className={cn(
              '-mb-px size-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-[3px]',
              arrowClassName
            )}
          />
        )}
        {Icon && (
          <span className="whitespace-nowrap no-underline">
            <Icon className="ml-1 inline-block size-3.5! shrink-0 align-[-0.125em]" />
          </span>
        )}
      </>
    );

    // TODO: remove this when we upgrade to latest version of Next.js
    // Files (zip, pdf, json, md, ...) also get a plain <a>: a NextLink would
    // prefetch them as routes, and those RSC requests 404.
    if (to?.includes('#') || isFileHref(to)) {
      return (
        <a
          className={className}
          href={to}
          ref={ref}
          onClick={handleClick}
          {...props}
          {...(linkRel && { rel: linkRel })}
        >
          {content}
        </a>
      );
    }

    if (to?.startsWith('/')) {
      return (
        <NextLink
          className={className}
          href={to}
          ref={ref}
          prefetch={prefetch ?? getDefaultPrefetch(to)}
          rel={rel}
          onClick={handleClick}
          {...props}
        >
          {content}
        </NextLink>
      );
    }

    return (
      <a
        className={className}
        href={to}
        ref={ref}
        onClick={handleClick}
        {...(isExternal && { target: '_blank', rel: 'noopener noreferrer' })}
        {...props}
        {...(linkRel && { rel: linkRel })}
      >
        {content}
      </a>
    );
  }
);

Link.displayName = 'Link';

Link.propTypes = {
  className: PropTypes.string,
  to: PropTypes.string,
  size: PropTypes.oneOf(Object.keys(styles.size)),
  theme: PropTypes.oneOf(Object.keys(styles.theme)),
  children: PropTypes.node.isRequired,
  withArrow: PropTypes.bool,
  arrowClassName: PropTypes.string,
  icon: PropTypes.oneOf(Object.keys(icons)),
  prefetch: PropTypes.bool,
  tagName: PropTypes.string,
  tagText: PropTypes.string,
  isExternal: PropTypes.bool,
  smoothScroll: PropTypes.bool,
  rel: PropTypes.string,
};

export default Link;
