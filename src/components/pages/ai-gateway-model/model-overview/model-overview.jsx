import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';

const ModelOverview = ({ content }) => (
  <section
    className="model-overview mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20"
    aria-labelledby="ai-gateway-model-overview-heading"
  >
    <Container size="1344">
      <SectionLabel className="mb-5" theme="white">
        {content.label}
      </SectionLabel>
      <h2
        className="max-w-280 text-5xl leading-[1.125] tracking-tighter text-pretty xl:max-w-232 xl:text-4xl xl:leading-[1.08] lg:max-w-192 lg:text-[2.25rem] md:text-[1.75rem]"
        id="ai-gateway-model-overview-heading"
      >
        {content.title} <span className="text-gray-new-50">{content.highlightedTitle}</span>
      </h2>

      <ul className="mt-18 grid grid-cols-3 gap-x-16 xl:gap-x-10 lg:mt-12 lg:gap-x-8 md:grid-cols-1 md:gap-y-10">
        {content.items.map(({ id, title, description }) => (
          <li className="border-t border-gray-new-20 pt-6" key={id}>
            <h3 className="text-[1.5rem] leading-snug tracking-tighter text-pretty xl:text-[1.375rem] md:text-xl">
              {title}
            </h3>
            <p className="mt-3 text-[1.0625rem] leading-normal tracking-extra-tight text-pretty text-gray-new-60 md:text-base">
              {description}
            </p>
          </li>
        ))}
      </ul>

      <p className="mt-12 text-sm leading-normal tracking-extra-tight text-gray-new-50 lg:mt-10">
        {content.source.text}{' '}
        <Link
          className="text-gray-new-80 underline decoration-gray-new-40 underline-offset-3 transition-colors duration-200 hover:text-white"
          to={content.source.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {content.source.linkText}
        </Link>
      </p>
    </Container>
  </section>
);

ModelOverview.propTypes = {
  content: PropTypes.shape({
    label: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    highlightedTitle: PropTypes.string.isRequired,
    items: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
        description: PropTypes.string.isRequired,
      })
    ).isRequired,
    source: PropTypes.shape({
      text: PropTypes.string.isRequired,
      linkText: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
    }).isRequired,
  }).isRequired,
};

export default ModelOverview;
