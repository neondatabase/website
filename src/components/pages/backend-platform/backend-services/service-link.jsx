import PropTypes from 'prop-types';

import Link from 'components/shared/link';
import LINKS from 'constants/links';

const destinations = {
  'postgres-database': [LINKS.lakebase, LINKS.postgresOverview],
  authentication: [LINKS.authPage, LINKS.authOverview],
  compute: [LINKS.functions, LINKS.functionsOverview],
  storage: [LINKS.objectStorage, LINKS.objectStorageOverview],
  'ai-gateway': [LINKS.aiGateway, LINKS.aiGatewayOverview],
};

const ServiceLink = ({ title, videoBase, currentProduct = null }) => {
  const [product, docs] = destinations[videoBase];
  const isCurrentProduct = product === currentProduct;

  return (
    <Link
      className="cursor-pointer rounded-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-45"
      arrowClassName="-rotate-45 motion-reduce:transition-none"
      to={isCurrentProduct ? docs : product}
      theme="white"
      aria-label={isCurrentProduct ? `Docs for ${title}` : `Explore ${title}`}
      withArrow
    >
      {isCurrentProduct ? 'Docs' : 'Explore'}
    </Link>
  );
};

ServiceLink.propTypes = {
  title: PropTypes.string.isRequired,
  videoBase: PropTypes.oneOf(Object.keys(destinations)).isRequired,
  currentProduct: PropTypes.string,
};

export default ServiceLink;
