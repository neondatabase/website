import PropTypes from 'prop-types';

import Container from 'components/shared/container';

import Products from './products';

// What sits under each product, matched to items by position. Three of them are the
// product videos from the /lakebase backend services section
// (public/videos/pages/backend-platform/backend-services); the
// site has no MCP Server video, so that one is a coded animation in the same style.
const MEDIA = [
  {
    type: 'video',
    videoBase: 'postgres-database',
    version: '20260827-2',
    aspectRatio: 'aspect-590/582',
    width: 590,
    height: 582,
  },
  {
    type: 'video',
    videoBase: 'compute',
    version: '20260827-2',
    aspectRatio: 'aspect-590/300',
    width: 590,
    height: 300,
  },
  // As tall as the Storage video on the homepage (590×680).
  { type: 'mcp', aspectRatio: 'aspect-590/680' },
  {
    type: 'video',
    videoBase: 'ai-gateway',
    version: '20260827-2',
    aspectRatio: 'aspect-590/220',
    width: 590,
    height: 220,
  },
];

// Continues the gray background of the FAQ right above it.
const KeyFacts = ({ title, highlightedTitle, items }) => (
  <section
    className="key-facts bg-gray-new-10 py-40 safe-paddings xl:py-32 lg:py-24 md:py-20 sm:py-16"
    id="key-facts"
  >
    <Container size="1344">
      <h2 className="max-w-256 text-[3rem] leading-dense font-normal tracking-tighter text-balance text-white xl:text-[2.5rem] lg:text-4xl md:text-[1.75rem]">
        {title} <span className="text-gray-new-50">{highlightedTitle}</span>
      </h2>
      <div className="mt-16 xl:mt-14 md:mt-10">
        <Products
          items={items.map((item, index) => ({ ...item, media: MEDIA[index % MEDIA.length] }))}
        />
      </div>
    </Container>
  </section>
);

KeyFacts.propTypes = {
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
