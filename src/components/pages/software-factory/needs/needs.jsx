import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';

const Needs = ({ label, title, highlightedTitle, items }) => (
  <section
    className="needs mt-40 bg-gray-new-10 py-40 safe-paddings xl:mt-32 xl:py-32 lg:mt-24 lg:py-24 md:mt-20 md:py-20 sm:py-16"
    id="database"
  >
    <Container size="1344">
      <SectionLabel theme="white">{label}</SectionLabel>
      {/* Heading and columns follow the shared NumberedSteps block (see /auth), with a
          second row and a link to each feature's docs. */}
      <h2 className="mt-5 max-w-216 text-[2.75rem] leading-dense font-normal tracking-tighter text-white xl:text-4xl lg:max-w-3xl lg:text-3xl md:mt-4 md:text-[1.75rem]">
        {title} <span className="text-gray-new-50">{highlightedTitle}</span>
      </h2>
      <ol className="mt-24 grid grid-cols-4 gap-x-8 gap-y-24 xl:mt-20 xl:gap-y-20 lg:mt-16 lg:grid-cols-2 lg:gap-x-6 lg:gap-y-10 md:mt-10 md:grid-cols-1 md:gap-y-8">
        {items.map(({ need, feature, description: itemDescription, url }, index) => (
          <li
            className="relative flex min-w-0 flex-col border-l border-gray-new-30 pl-4 md:border-none md:pl-0"
            key={need}
          >
            <span
              className="font-mono text-lg leading-normal tracking-extra-tight text-white lg:text-base"
              aria-hidden
            >
              {String(index + 1).padStart(2, '0')}
            </span>
            <h3 className="mt-14 text-2xl leading-tight font-normal tracking-extra-tight text-balance text-white xl:mt-12 xl:text-[1.375rem] lg:mt-10 lg:text-xl md:mt-5">
              {need}
            </h3>
            <p className="mt-3 mb-6 text-lg leading-normal tracking-extra-tight text-gray-new-70 lg:text-base">
              {itemDescription}
            </p>
            <Link
              className="mt-auto self-start text-[0.9375rem] leading-none font-medium tracking-extra-tight"
              theme="white"
              to={url}
              withArrow
            >
              {feature}
            </Link>
          </li>
        ))}
      </ol>
    </Container>
  </section>
);

Needs.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  highlightedTitle: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      need: PropTypes.string.isRequired,
      feature: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
    })
  ).isRequired,
};

export default Needs;
