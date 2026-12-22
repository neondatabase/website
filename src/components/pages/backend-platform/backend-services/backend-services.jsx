import PropTypes from 'prop-types';

import Container from 'components/shared/container';
import { sharedBackendPlatformContent } from 'constants/backend-platform-page-content';
import { cn } from 'utils/cn';

import HeroServices from './service-videos';

const { backendServices } = sharedBackendPlatformContent;

const VIDEO_META = {
  'postgres-database': {
    aspectRatio: 'aspect-295/291',
    width: 590,
    height: 582,
  },
  authentication: {
    aspectRatio: 'aspect-59/44',
    width: 590,
    height: 440,
  },
  compute: {
    aspectRatio: 'aspect-59/30',
    width: 590,
    height: 300,
  },
  storage: {
    aspectRatio: 'aspect-59/68',
    width: 590,
    height: 680,
  },
  'ai-gateway': {
    aspectRatio: 'aspect-59/22',
    width: 590,
    height: 220,
  },
};

const serviceItems = Object.entries(VIDEO_META).map(([videoBase, metadata]) => ({
  videoBase,
  ...backendServices.itemsByVideo[videoBase],
  ...metadata,
}));

const BackendServices = ({
  currentProduct,
  title = backendServices.title,
  highlightedTitle = backendServices.highlightedTitle,
  className = null,
  contentClassName = null,
}) => (
  <section
    id="backend-services"
    aria-labelledby="backend-services-heading"
    className={cn(
      'backend-services bg-gray-new-10 pt-40 safe-paddings pb-20 xl:pt-32 xl:pb-16 lg:pt-24 lg:pb-12 md:pt-20 md:pb-10',
      className
    )}
  >
    <Container size="1600">
      <h2
        id="backend-services-heading"
        className="max-w-275 text-[2.75rem] leading-dense tracking-tighter xl:max-w-240 xl:text-[2.25rem] lg:max-w-190 lg:text-[2rem] md:text-[1.75rem]"
      >
        {title} <span className="text-gray-new-50">{highlightedTitle}</span>
      </h2>
      <div className={cn('mt-18 md:mt-14', contentClassName)}>
        <HeroServices
          items={serviceItems}
          currentProduct={currentProduct}
          mediaLoading="in-view"
          variant="lighten"
          videoDirectory="/videos/pages/backend-platform/backend-services"
          videoVersion="20260827-2"
        />
      </div>
    </Container>
  </section>
);

BackendServices.propTypes = {
  currentProduct: PropTypes.string.isRequired,
  title: PropTypes.string,
  highlightedTitle: PropTypes.string,
  className: PropTypes.string,
  contentClassName: PropTypes.string,
};

export default BackendServices;
