import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
import BackendHero from 'components/pages/backend-platform/hero';
import Architecture from 'components/pages/lakebase/architecture';
import Autoscaling from 'components/pages/lakebase/autoscaling';
import CustomerResults from 'components/pages/lakebase/customer-results';
import DynamicDatabases from 'components/pages/lakebase/dynamic-databases';
import FromFirstLine from 'components/pages/lakebase/from-first-line';
import HeroIllustration from 'components/pages/lakebase/hero/illustration';
import Ltap from 'components/pages/lakebase/ltap';
import AgentSetup from 'components/shared/agent-setup';
import Collections from 'components/shared/collections';
import Configuration from 'components/shared/configuration';
import Faq from 'components/shared/faq';
import JsonLd from 'components/shared/json-ld';
import { lakebasePageContent } from 'constants/backend-platform-page-content';
import LINKS from 'constants/links';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';
import getProductPageJsonLd from 'utils/get-product-page-json-ld';

export const metadata = getMetadata(SEO_DATA.lakebase);

const jsonLd = getProductPageJsonLd({
  seo: SEO_DATA.lakebase,
  updatedOn: lakebasePageContent.updatedOn,
  faqItems: lakebasePageContent.faqItems,
});

const LakebasePage = () => (
  <BackendPlatformPage>
    <JsonLd data={jsonLd} id="lakebase-json-ld" />
    <BackendHero
      className="hero relative pt-46.5 md:pt-24"
      content={lakebasePageContent.hero}
      headingClassName="max-w-206.5 leading-none 2xl:max-w-190 2xl:text-[4rem] xl:max-w-180 lg:max-w-160 md:max-w-136"
      headingId="lakebase-hero-heading"
      headingRowClassName="gap-x-16 xl:flex-col xl:items-start xl:gap-y-8"
      illustration={
        <HeroIllustration description={lakebasePageContent.hero.illustrationDescription} />
      }
      logosClassName="relative"
      testIdPrefix="lakebase"
    />
    <AgentSetup id="lakebase-setup" {...lakebasePageContent.setup} />
    <Architecture />
    <Ltap />
    <Autoscaling content={lakebasePageContent.autoscaling} />
    <CustomerResults />
    <DynamicDatabases />
    <Configuration content={lakebasePageContent.configuration} id="data-api" />
    <FromFirstLine />
    <Collections items={lakebasePageContent.learn} />
    <Faq
      className="mt-40! xl:mt-32! lg:mt-24! md:mt-20! [&_p_a]:underline [&_p_a]:underline-offset-2"
      updatedOn={lakebasePageContent.updatedOn}
      items={lakebasePageContent.faqItems}
      titleLines={lakebasePageContent.faqTitleLines}
      variant="light"
    />
    <Collections items={lakebasePageContent.deepDives} />
    <BackendServices
      currentProduct={LINKS.lakebase}
      className="mt-40 pb-40 xl:mt-32 lg:mt-24 md:mt-20"
      contentClassName="mt-[73.5px] min-h-[441px]"
      {...lakebasePageContent.backendServices}
    />
  </BackendPlatformPage>
);

export default LakebasePage;

export const revalidate = false;
