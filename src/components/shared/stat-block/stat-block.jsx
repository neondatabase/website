import PropTypes from 'prop-types';

import Link from 'components/shared/link';
import { cn } from 'utils/cn';

const StatBlock = ({ value, children, linkText = null, linkUrl = null, className }) => {
  const isExternal = linkUrl?.startsWith('http');

  return (
    <figure
      className={cn('stat-block not-prose my-8 flex max-w-[580px] flex-col gap-y-1.5', className)}
    >
      <strong className="text-[48px] leading-none font-medium tracking-tighter text-black-pure dark:text-white sm:text-[40px]">
        {value}
      </strong>
      <figcaption className="text-base leading-normal tracking-extra-tight text-gray-new-40 dark:text-gray-new-60">
        {children}
      </figcaption>
      {linkText && linkUrl && (
        // Same treatment as the "Learn more" links in the pricing Special programs cards.
        <Link
          className={cn(
            'mt-auto pt-4 text-base leading-snug font-medium tracking-extra-tight',
            // Let a long study name wrap with the arrow kept after its last word.
            'block! [&>span]:inline [&>svg]:ml-2 [&>svg]:inline-block [&>svg]:align-[-1px]',
            'text-gray-new-80 transition-colors hover:text-white',
            '[&_svg]:text-gray-new-60'
          )}
          to={linkUrl}
          target={isExternal ? '_blank' : undefined}
          rel={isExternal ? 'noopener noreferrer' : undefined}
          theme="gray-80"
          withArrow
        >
          {linkText}
        </Link>
      )}
    </figure>
  );
};

StatBlock.propTypes = {
  value: PropTypes.string.isRequired,
  children: PropTypes.node.isRequired,
  linkText: PropTypes.string,
  linkUrl: PropTypes.string,
  className: PropTypes.string,
};

export default StatBlock;
