import PropTypes from 'prop-types';

import { SPONSORED_PROJECTS } from 'constants/sponsored-projects';
import { cn } from 'utils/cn';

import NodePostgresLogo from './images/node-postgres.inline.svg';
import TanStackLogo from './images/tanstack.inline.svg';

// node-postgres has no wordmark, so its icon sits next to the name the way node-postgres.com shows it.
const logos = {
  tanstack: () => <TanStackLogo className="h-6 w-auto md:h-5" aria-hidden />,
  'node-postgres': () => (
    <span className="flex items-center gap-1.5">
      <NodePostgresLogo className="h-6 w-auto md:h-5" aria-hidden />
      <span className="text-lg leading-none font-extrabold tracking-tight md:text-base">
        node-postgres
      </span>
    </span>
  ),
};

const SponsoredProjects = ({ title = 'Sponsored by Neon.', className }) => (
  <div
    className={cn(
      'sponsored-projects not-prose my-8 flex max-w-3xl items-center gap-8 md:flex-col md:items-start md:gap-4',
      className
    )}
  >
    <p className="m-0 min-w-[144px] text-base leading-snug tracking-tight text-black-new dark:text-[#C9CBCF]">
      {title}
    </p>
    <ul className="m-0! flex flex-wrap items-center gap-x-10 gap-y-4 p-0!">
      {SPONSORED_PROJECTS.map(({ id, name, url }) => {
        const Logo = logos[id];
        return (
          <li key={id} className="m-0! before:content-none!">
            <a
              className="flex text-gray-new-50 transition-colors duration-200 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white"
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={name}
            >
              <Logo />
            </a>
          </li>
        );
      })}
    </ul>
  </div>
);

SponsoredProjects.propTypes = {
  title: PropTypes.string,
  className: PropTypes.string,
};

export default SponsoredProjects;
