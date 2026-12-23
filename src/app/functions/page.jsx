import { Suspense } from 'react';

import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
import BuiltForAgents from 'components/pages/backend-platform/built-for-agents';
import BackendHero from 'components/pages/backend-platform/hero';
import BackendCompute from 'components/pages/functions/backend-compute';
import Branching from 'components/pages/functions/branching';
import HeroIllustration from 'components/pages/functions/hero/illustration';
import TemplatesPreview from 'components/pages/functions/templates-preview';
import AgentSetup from 'components/shared/agent-setup';
import Collections from 'components/shared/collections';
import Faq from 'components/shared/faq';
import JsonLd from 'components/shared/json-ld';
import { functionsPageContent } from 'constants/backend-platform-page-content';
import LINKS from 'constants/links';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';
import getProductPageJsonLd from 'utils/get-product-page-json-ld';

export const metadata = getMetadata(SEO_DATA.functions);

export const revalidate = 3600;

const jsonLd = getProductPageJsonLd({
  seo: SEO_DATA.functions,
  updatedOn: functionsPageContent.updatedOn,
  faqItems: functionsPageContent.faqItems,
});

const FunctionsPage = () => (
  <BackendPlatformPage>
    <JsonLd data={jsonLd} id="functions-json-ld" />
    <BackendHero
      className="bg-black-pure pt-[146px] text-white xl:pt-[122px] lg:pt-[98px] md:pt-24"
      content={functionsPageContent.hero}
      dataFigmaNodeId="3122:1263"
      headingClassName="max-w-[878px] leading-[1.125] xl:text-6xl sm:text-[2.5rem]"
      headingId="functions-hero-heading"
      headingRowClassName="gap-12 lg:flex-col lg:items-start"
      illustration={<HeroIllustration />}
      illustrationClassName="overflow-hidden"
      logos={[]}
    />
    <AgentSetup id="functions-setup" {...functionsPageContent.setup} />
    <BackendCompute />
    <Branching />
    <Suspense fallback={null}>
      <TemplatesPreview />
    </Suspense>
    <Collections items={functionsPageContent.learn} />
    <Faq
      className="mt-40! xl:mt-32! lg:mt-24! md:mt-20! [&_p_a]:underline [&_p_a]:underline-offset-2"
      updatedOn={functionsPageContent.updatedOn}
      items={functionsPageContent.faqItems}
      titleLines={functionsPageContent.faqTitleLines}
      variant="light"
    />
    <Collections items={functionsPageContent.deepDives} />
    <BackendServices
      className="mt-40 xl:mt-32 lg:mt-24 md:mt-20"
      currentProduct={LINKS.functions}
      {...functionsPageContent.backendServices}
    />
    <BuiltForAgents />
  </BackendPlatformPage>
);

export default FunctionsPage;
