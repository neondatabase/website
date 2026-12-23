import Benefits from 'components/pages/auth/benefits';
import Branching from 'components/pages/auth/branching';
import HeroAnimation from 'components/pages/auth/hero/hero-animation';
import Identity from 'components/pages/auth/identity';
import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
import BuiltForAgents from 'components/pages/backend-platform/built-for-agents';
import BackendHero from 'components/pages/backend-platform/hero';
import AgentSetup from 'components/shared/agent-setup';
import Collections from 'components/shared/collections';
import Faq from 'components/shared/faq';
import JsonLd from 'components/shared/json-ld';
import { authPageContent } from 'constants/auth-page-content';
import LINKS from 'constants/links';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';
import getProductPageJsonLd from 'utils/get-product-page-json-ld';

export const metadata = getMetadata(SEO_DATA.auth);

const jsonLd = getProductPageJsonLd({
  seo: SEO_DATA.auth,
  updatedOn: authPageContent.updatedOn,
  faqItems: authPageContent.faqItems,
});

const AuthPage = () => (
  <BackendPlatformPage>
    <JsonLd data={jsonLd} id="auth-json-ld" />
    <BackendHero
      className="relative pt-45.5 text-white md:pt-24"
      content={authPageContent.hero}
      dataFigmaNodeId="2131:7296"
      headingClassName="max-w-233 leading-none md:text-4xl"
      headingId="auth-hero-heading"
      illustration={<HeroAnimation description={authPageContent.hero.illustrationDescription} />}
      illustrationClassName="overflow-hidden"
      logos={[]}
      testIdPrefix="auth"
    />
    <AgentSetup id="auth-setup" className="pb-0 lg:pb-0 md:pb-0" {...authPageContent.setup} />
    <Benefits content={authPageContent.benefits} />
    <Branching content={authPageContent.branching} />
    <Identity content={authPageContent.identity} />
    <Collections items={authPageContent.learn} />
    <Faq
      className="mt-40! xl:mt-32! lg:mt-24! md:mt-20! [&_p_a]:underline [&_p_a]:underline-offset-2"
      updatedOn={authPageContent.updatedOn}
      items={authPageContent.faqItems}
      titleLines={authPageContent.faqTitleLines}
      variant="light"
    />
    <Collections items={authPageContent.deepDives} />
    <BackendServices
      className="mt-40 xl:mt-32 lg:mt-24 md:mt-20"
      currentProduct={LINKS.authPage}
      {...authPageContent.backendServices}
    />
    <BuiltForAgents />
  </BackendPlatformPage>
);

export default AuthPage;

export const revalidate = false;
