import PropTypes from 'prop-types';

import ProjectLogo from 'components/shared/sponsored-projects/logos';
import { SPONSORED_PROJECTS } from 'constants/sponsored-projects';
import { cn } from 'utils/cn';

import styles from './project-marquee.module.css';

// The list renders twice so the loop has no gap. The copy is hidden from assistive tech.
const ProjectMarquee = ({ className = null }) => (
  <div className={cn('min-w-0', className)}>
    <p className="flex items-center gap-4 text-base leading-snug tracking-extra-tight text-gray-new-70 after:h-px after:grow after:bg-gray-new-20">
      Proudly sponsoring
    </p>
    <div className={cn('logos-animated mt-5 flex', styles.track)}>
      {[false, true].map((isCopy) => (
        <ul
          className="logos-content flex shrink-0 items-center"
          aria-hidden={isCopy}
          key={String(isCopy)}
        >
          {SPONSORED_PROJECTS.map(({ id, name, url }) => (
            <li key={id}>
              <a
                className="flex h-11 items-center text-xl text-gray-new-60 outline-offset-[-2px] transition-colors hover:text-white focus-visible:text-white md:text-lg"
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={name}
                tabIndex={isCopy ? -1 : undefined}
              >
                <ProjectLogo id={id} name={name} />
              </a>
            </li>
          ))}
        </ul>
      ))}
    </div>
  </div>
);

ProjectMarquee.propTypes = {
  className: PropTypes.string,
};

export default ProjectMarquee;
