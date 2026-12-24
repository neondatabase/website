import PropTypes from 'prop-types';

import Button from 'components/shared/button';
import Container from 'components/shared/container';
import ProjectLogo, { marks } from 'components/shared/sponsored-projects/logos';
import { FORM_ANCHOR } from 'constants/open-source-program';
import { SPONSORED_PROJECTS } from 'constants/sponsored-projects';
import { cn } from 'utils/cn';

import SectionHeading from '../section-heading';

// A few projects get large cards with a description. A long list becomes a compact logo wall.
const LARGE_CARDS_LIMIT = 5;

const getGridClasses = (count) => {
  // Prefer five columns when both layouts have complete rows (e.g. 20 projects).
  const desktop = count % 5 === 0 ? 'grid-cols-5' : 'grid-cols-4';
  if (count <= LARGE_CARDS_LIMIT) return [desktop, 'lg:grid-cols-2 md:grid-cols-1'];

  const tabletColumns = count % 3 === 0 && count % 4 !== 0 ? 3 : 4;
  return [
    desktop,
    tabletColumns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-4',
    'md:grid-cols-2',
    // A single remaining logo fills the last row.
    count % tabletColumns === 1 && 'lg:[&>li:last-child]:col-span-full',
    count % 2 === 1 && 'md:[&>li:last-child]:col-span-full',
  ];
};

const Projects = ({ projects = SPONSORED_PROJECTS }) => {
  const isLarge = projects.length <= LARGE_CARDS_LIMIT;

  return (
    <section
      className="projects mb-40 scroll-mt-28 safe-paddings xl:mb-32 lg:mb-24 md:mb-20"
      id="projects"
    >
      <Container size="1344">
        <div className="flex items-end justify-between gap-10 md:flex-col md:items-start md:gap-7">
          <SectionHeading
            title="Proudly sponsoring."
            description={
              <>
                Open source {/* Keeps "projects" on the second line on wider screens. */}
                <span className="whitespace-nowrap md:whitespace-normal">
                  projects developers
                </span>{' '}
                rely on.
              </>
            }
          />
          <Button
            className="shrink-0"
            size="new"
            theme="white-filled"
            to={FORM_ANCHOR}
            tagName="Open Source Program Projects"
            smoothScroll
          >
            Apply now
          </Button>
        </div>

        {/* Same grid as the case studies page: each cell has its own border, and borders overlap. */}
        <ul
          className={cn('mt-14 grid pt-px pl-px lg:mt-10 md:mt-8', getGridClasses(projects.length))}
        >
          {projects.map(({ id, name, url, description }) => {
            const Mark = marks[id];

            return (
              <li className={cn('-mt-px -ml-px', !isLarge && 'h-[170px] lg:h-36 md:h-28')} key={id}>
                <a
                  className={cn(
                    'group flex size-full border border-gray-new-20 bg-[#080808] transition-colors duration-200 hover:bg-gray-new-8',
                    isLarge ? 'flex-col p-6 xl:p-5' : 'items-center justify-center p-6 md:p-3'
                  )}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={isLarge ? undefined : name}
                >
                  {isLarge ? (
                    <>
                      <span className="flex size-8 items-center text-2xl leading-none text-white">
                        {Mark ? <Mark className="size-8" aria-hidden /> : name[0]}
                      </span>
                      <span className="mt-5 text-xl leading-tight tracking-extra-tight text-white md:mt-4">
                        {name}
                      </span>
                      <span className="mt-1.5 text-base leading-normal tracking-extra-tight text-pretty text-gray-new-60">
                        {description}
                      </span>
                    </>
                  ) : (
                    <span className="text-xl text-gray-new-80 transition-colors duration-200 group-hover:text-white lg:text-lg md:text-[clamp(0.875rem,4.5vw,1rem)]">
                      <ProjectLogo id={id} name={name} />
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
};

Projects.propTypes = {
  projects: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
      description: PropTypes.string,
    })
  ),
};

export default Projects;
