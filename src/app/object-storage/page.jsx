import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
import BuiltForAgents from 'components/pages/backend-platform/built-for-agents';
import BackendHero from 'components/pages/backend-platform/hero';
import HeroAnimation from 'components/pages/object-storage/hero/hero-animation';
import AgentSetup from 'components/shared/agent-setup';
import Collections from 'components/shared/collections';
import Configuration from 'components/shared/configuration';
import Faq from 'components/shared/faq';
import JsonLd from 'components/shared/json-ld';
import NumberedSteps from 'components/shared/numbered-steps';
import ProductBenefits from 'components/shared/product-benefits';
import LINKS from 'constants/links';
import { objectStoragePageContent } from 'constants/object-storage-page-content';
import SEO_DATA from 'constants/seo-data';
import branchableStorageImage from 'images/pages/object-storage/branchable-storage.jpg';
import CopyOnWrite from 'images/pages/object-storage/copy-on-write.inline.svg';
import Disposable from 'images/pages/object-storage/disposable.inline.svg';
import IsolatedByDefault from 'images/pages/object-storage/isolated-by-default.inline.svg';
import oneCredentialImage from 'images/pages/object-storage/one-credential.jpg';
import s3CompatibleImage from 'images/pages/object-storage/s3-compatible.jpg';
import getMetadata from 'utils/get-metadata';
import getProductPageJsonLd from 'utils/get-product-page-json-ld';

const ITEM_IMAGES = {
  's3-compatible': s3CompatibleImage,
  'one-credential': oneCredentialImage,
  'branchable-storage': branchableStorageImage,
};

const ENVIRONMENT_VISUALS = {
  'isolated-by-default': <IsolatedByDefault className="h-full w-auto" />,
  'copy-on-write': <CopyOnWrite className="h-full w-auto" />,
  disposable: <Disposable className="h-full w-auto" />,
};

export const metadata = getMetadata(SEO_DATA.objectStorage);

const jsonLd = getProductPageJsonLd({
  seo: SEO_DATA.objectStorage,
  updatedOn: objectStoragePageContent.updatedOn,
  faqItems: objectStoragePageContent.faqItems,
});

const ObjectStoragePage = () => (
  <BackendPlatformPage>
    <JsonLd data={jsonLd} id="object-storage-json-ld" />
    <BackendHero
      className="relative pt-46.5 text-white md:pt-24"
      content={objectStoragePageContent.hero}
      dataFigmaNodeId="2070:4694"
      headingClassName="max-w-209.5 leading-none xl:max-w-196 lg:max-w-172 md:max-w-136 md:text-4xl"
      headingId="object-storage-hero-heading"
      illustration={<HeroAnimation />}
      illustrationClassName="overflow-hidden"
      logos={[]}
      testIdPrefix="object-storage"
    />
    <ProductBenefits
      className="storage-benefits"
      {...objectStoragePageContent.storageBenefits}
      itemImages={ITEM_IMAGES}
      unoptimizedImages
    />
    <NumberedSteps
      className="isolated-environments"
      id="object-storage-isolated-environments"
      figmaNodeId="2070:6669"
      itemVisuals={ENVIRONMENT_VISUALS}
      {...objectStoragePageContent.isolatedEnvironments}
    />
    <AgentSetup id="object-storage-agent-setup" {...objectStoragePageContent.setup} />
    <Configuration
      content={objectStoragePageContent.configuration}
      id="object-storage-configuration"
      figmaNodeId="2070:6690"
    />
    <Collections items={objectStoragePageContent.collections} />
    <Faq
      className="mt-40 xl:mt-32 lg:mt-24 md:mt-20 [&_p_a]:underline [&_p_a]:underline-offset-2"
      updatedOn={objectStoragePageContent.updatedOn}
      items={objectStoragePageContent.faqItems}
      titleLines={objectStoragePageContent.faqTitleLines}
      variant="light"
    />
    <BackendServices
      currentProduct={LINKS.objectStorage}
      title={objectStoragePageContent.backendServicesTitle}
    />
    <BuiltForAgents />
  </BackendPlatformPage>
);

export default ObjectStoragePage;

export const revalidate = false;
