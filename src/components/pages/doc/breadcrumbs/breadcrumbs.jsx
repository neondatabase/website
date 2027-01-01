import PropTypes from 'prop-types';
import { Fragment } from 'react';

import Link from 'components/shared/link';
import { DOCS_BASE_PATH } from 'constants/docs';
import LINKS from 'constants/links';
import HomeIcon from 'icons/docs/home.inline.svg';
import { cn } from 'utils/cn';

const linkClassName =
  'transition-colors duration-200 hover:text-black dark:hover:text-white rounded-sm';

const Breadcrumbs = ({ className, breadcrumbs, baseUrl = DOCS_BASE_PATH }) => (
  <div
    className={cn(
      'mb-7 flex flex-wrap items-center gap-x-1.5 text-[15px] leading-none tracking-extra-tight text-gray-new-40 dark:text-gray-new-60',
      className
    )}
  >
    <Link
      className={linkClassName}
      to={baseUrl}
      aria-label={
        baseUrl.startsWith('/postgresql') ? 'PostgreSQL tutorials home' : 'Documentation home'
      }
    >
      <HomeIcon aria-hidden />
    </Link>

    {breadcrumbs.map(({ title, slug, href: customHref }, index) => {
      const isLast = index === breadcrumbs.length - 1;
      let href;
      if (customHref) {
        href = customHref;
      } else if (slug === 'guides') {
        href = LINKS.guides;
      } else if (slug === 'faqs') {
        href = LINKS.faqs;
      } else {
        href = `${baseUrl}${slug}`;
      }

      return (
        <Fragment key={index}>
          <span>/</span>
          {slug || customHref ? (
            <Link className={linkClassName} to={href}>
              {title}
            </Link>
          ) : (
            <span
              className={cn(
                isLast
                  ? 'text-gray-new-10 dark:text-gray-new-94'
                  : 'text-gray-new-40 dark:text-gray-new-60'
              )}
            >
              {title}
            </span>
          )}
        </Fragment>
      );
    })}
  </div>
);

Breadcrumbs.propTypes = {
  className: PropTypes.string,
  breadcrumbs: PropTypes.arrayOf(
    PropTypes.exact({
      title: PropTypes.string.isRequired,
      slug: PropTypes.string,
      href: PropTypes.string,
    })
  ).isRequired,
  baseUrl: PropTypes.string.isRequired,
};

export default Breadcrumbs;
