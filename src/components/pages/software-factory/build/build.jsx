import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import CopyCommand from 'components/shared/copy-command';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';

// Rows follow the benefits block on /auth: label, title, then description with one
// action under it (a command to copy, or a link when there's no command). Rows with
// a command link to their page from the title.
const Build = ({ label, title, highlightedTitle, items }) => (
  <section
    className="build mt-40 scroll-mt-24 safe-paddings xl:mt-32 lg:mt-24 md:mt-20"
    id="build-yours"
  >
    <Container size="1344">
      <SectionLabel theme="white">{label}</SectionLabel>
      <h2 className="mt-5 max-w-272 text-5xl leading-dense font-normal tracking-tighter text-pretty text-white xl:text-4xl lg:text-[2.25rem] md:mt-4 md:text-[1.75rem]">
        {title} <span className="text-gray-new-50">{highlightedTitle}</span>
      </h2>
      <ol className="mt-14 flex flex-col gap-y-11 lg:mt-12 md:mt-10 md:gap-y-8">
        {items.map(({ label: itemLabel, title: itemTitle, description, command, link }) => (
          <li
            className="grid grid-cols-[16rem_minmax(0,1fr)] gap-x-32 border-t border-gray-new-20 pt-5.75 xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-x-8 lg:grid-cols-1 lg:gap-y-4 md:gap-y-2"
            key={itemTitle}
          >
            <span className="pt-2.25 text-lg leading-tight tracking-extra-tight text-gray-new-50 lg:pt-0 md:text-base">
              {itemLabel}
            </span>
            <div className="grid grid-cols-[minmax(0,4fr)_minmax(0,5fr)] gap-x-24 xl:gap-x-8 md:grid-cols-1 md:gap-y-3">
              <h3 className="text-[2rem] leading-snug tracking-tighter text-pretty text-white xl:text-[1.75rem] lg:text-2xl md:text-xl">
                {command ? (
                  <Link
                    className="transition-colors duration-200 hover:text-gray-new-80"
                    to={link.url}
                    aria-label={`${itemTitle}: ${link.label}`}
                  >
                    {itemTitle}
                  </Link>
                ) : (
                  itemTitle
                )}
              </h3>
              <div className="min-w-0 pt-1.25 lg:pt-0">
                <p className="text-xl leading-normal tracking-extra-tight text-pretty text-gray-new-70 xl:text-lg md:text-base">
                  {description}
                </p>
                <div className="mt-6 lg:mt-5 md:mt-4">
                  {command ? (
                    <CopyCommand
                      className="h-auto min-h-11 py-3 leading-snug md:text-sm sm:px-3 sm:text-xs [&>span:nth-child(2)]:break-words [&>span:nth-child(2)]:whitespace-normal"
                      command={command}
                      trackingLabel={`Software factory build: ${itemTitle}`}
                    />
                  ) : (
                    <Link
                      className="gap-2 text-base leading-none tracking-extra-tight hover:text-white! [&:hover>svg]:text-white! [&>svg]:text-gray-new-60! [&>svg]:transition-all!"
                      theme="white"
                      to={link.url}
                      withArrow
                    >
                      {link.label}
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </Container>
  </section>
);

Build.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  highlightedTitle: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      label: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      command: PropTypes.string,
      link: PropTypes.shape({
        label: PropTypes.string.isRequired,
        url: PropTypes.string.isRequired,
      }).isRequired,
    })
  ).isRequired,
};

export default Build;
