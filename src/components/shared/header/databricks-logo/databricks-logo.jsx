import Image from 'next/image';
import PropTypes from 'prop-types';

import databricksLogoDark from 'components/shared/footer/images/databricks-logo-dark.svg';
import databricksLogoLight from 'components/shared/footer/images/databricks-logo-light.svg';
import Link from 'components/shared/link';
import { cn } from 'utils/cn';

const DATABRICKS_URL = 'https://www.databricks.com';

/**
 * Header lockup for the Databricks-led brand variant: the Databricks wordmark
 * carries the logo slot and links to databricks.com, and Neon appears as plain
 * text next to it linking home.
 */
const DatabricksLogo = ({ className = null }) => (
  <div className={cn('flex shrink-0 items-center gap-x-3.5 sm:gap-x-2.5', className)}>
    <a
      className="block focus-visible:outline-offset-4"
      href={DATABRICKS_URL}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span className="sr-only">Databricks</span>
      <Image
        className="h-5 w-auto dark:hidden sm:h-4"
        src={databricksLogoLight}
        width={126}
        height={20}
        alt=""
        priority
      />
      <Image
        className="hidden h-5 w-auto dark:block sm:h-4"
        src={databricksLogoDark}
        width={126}
        height={20}
        alt=""
        priority
      />
    </a>
    <span className="h-5 w-px bg-gray-new-70 dark:bg-gray-new-30 sm:h-4" aria-hidden="true" />
    <Link
      className="text-[1.125rem] leading-none font-medium tracking-tight text-black-pure focus-visible:outline-offset-4 dark:text-white sm:text-base"
      to="/"
    >
      Neon
    </Link>
  </div>
);

DatabricksLogo.propTypes = {
  className: PropTypes.string,
};

export default DatabricksLogo;
