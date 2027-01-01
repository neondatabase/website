import { SPONSORED_PROJECTS } from 'constants/sponsored-projects';

import ProjectLogo from './logos';

const SponsoredProjects = () => (
  <div className="sponsored-projects not-prose my-8 max-w-3xl">
    <p className="m-0 text-base leading-snug tracking-tight text-black-new dark:text-[#C9CBCF]">
      Proudly sponsoring
    </p>
    <ul className="m-0! mt-5! flex flex-wrap items-center gap-x-8 gap-y-4 p-0!">
      {SPONSORED_PROJECTS.map(({ id, name, url }) => (
        <li key={id} className="m-0! before:content-none!">
          <a
            className="flex min-h-8 items-center text-gray-new-50 transition-colors duration-200 hover:text-black-pure dark:text-gray-new-60 dark:hover:text-white"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={name}
          >
            <ProjectLogo id={id} name={name} />
          </a>
        </li>
      ))}
    </ul>
  </div>
);

export default SponsoredProjects;
