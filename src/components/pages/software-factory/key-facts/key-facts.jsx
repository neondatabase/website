import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import Link from 'components/shared/link';
import SectionLabel from 'components/shared/section-label';

import ILLUSTRATIONS from './illustrations';

const KeyFacts = ({ label, title, highlightedTitle, items }) => (
  <section className="key-facts mt-40 safe-paddings xl:mt-32 lg:mt-24 md:mt-20" id="key-facts">
    <Container size="1344">
      <SectionLabel theme="white">{label}</SectionLabel>
      <h2 className="mt-5 max-w-256 text-[3rem] leading-dense font-normal tracking-tighter text-balance text-white xl:text-[2.5rem] lg:text-4xl md:mt-4 md:text-[1.75rem]">
        {title} <span className="text-gray-new-50">{highlightedTitle}</span>
      </h2>
      <div className="mt-16 xl:mt-14 md:mt-10">
        <ul className="grid grid-cols-4 gap-x-4 gap-y-10 lg:grid-cols-2 sm:grid-cols-1">
          {items.map(({ product, description, url }, index) => {
            const Illustration = ILLUSTRATIONS[index % ILLUSTRATIONS.length];
            return (
              <li className="flex flex-col" key={product}>
                <div
                  className="relative flex h-56 items-center overflow-hidden bg-gray-new-8 p-6 xl:h-52 xl:p-5 lg:h-56 sm:h-auto sm:py-8"
                  aria-hidden
                >
                  <div className="relative w-full">
                    <Illustration />
                  </div>
                </div>
                {/* Same text style as the product cards on the homepage: title and
                    description run together as one paragraph. */}
                <div className="mt-5 mb-5 text-lg leading-tight tracking-extra-tight text-balance text-gray-new-60 lg:text-base">
                  <h3 className="inline font-medium text-white">{product}.</h3>{' '}
                  <p className="inline">{description}</p>
                </div>
                <Link
                  className="mt-auto text-sm leading-none font-medium tracking-extra-tight"
                  theme="white"
                  to={url}
                  withArrow
                >
                  Docs
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </Container>
  </section>
);

KeyFacts.propTypes = {
  label: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
  highlightedTitle: PropTypes.string.isRequired,
  items: PropTypes.arrayOf(
    PropTypes.shape({
      product: PropTypes.string.isRequired,
      description: PropTypes.string.isRequired,
      url: PropTypes.string.isRequired,
    })
  ).isRequired,
};

export default KeyFacts;
