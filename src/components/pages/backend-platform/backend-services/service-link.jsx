import PropTypes from 'prop-types';

import Link from 'components/shared/link';
import LINKS from 'constants/links';
import ArrowRightIcon from 'icons/arrow-right.inline.svg';
import { cn } from 'utils/cn';

const destinations = {
  'postgres-database': [LINKS.lakebase, LINKS.postgresOverview],
  authentication: [LINKS.authPage, LINKS.authOverview],
  compute: [LINKS.functions, LINKS.functionsOverview],
  storage: [LINKS.objectStorage, LINKS.objectStorageOverview],
  'ai-gateway': [LINKS.aiGateway, LINKS.aiGatewayOverview],
};

const ServiceLink = ({ title, videoBase, aspectRatio, currentProduct = null, children }) => {
  const [product, docs] = destinations[videoBase];
  const isCurrentProduct = product === currentProduct;

  return (
    <Link
      className="group/service-link mt-3 block cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-45"
      to={isCurrentProduct ? docs : product}
      theme="white"
      aria-label={
        isCurrentProduct ? `Learn more about ${title} in the docs` : `Learn more about ${title}`
      }
    >
      <span className="inline-flex items-center gap-2">
        Learn more
        <ArrowRightIcon
          className="-mb-px size-3.5 shrink-0 text-gray-new-60 group-hover/service-link:text-white group-focus-visible/service-link:text-white motion-safe:transition-[color,translate] motion-safe:duration-200 motion-safe:group-hover/service-link:translate-x-[3px]"
          aria-hidden="true"
        />
      </span>
      <span
        className={cn(
          'relative mt-4 block w-full overflow-hidden bg-[#111315] ring-1 ring-white/5',
          aspectRatio
        )}
      >
        {children}
      </span>
    </Link>
  );
};

ServiceLink.propTypes = {
  title: PropTypes.string.isRequired,
  videoBase: PropTypes.oneOf(Object.keys(destinations)).isRequired,
  aspectRatio: PropTypes.string.isRequired,
  currentProduct: PropTypes.string,
  children: PropTypes.node,
};

export default ServiceLink;
