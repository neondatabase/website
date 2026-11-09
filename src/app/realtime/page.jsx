import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
import BuiltForAgents from 'components/pages/backend-platform/built-for-agents';
import BackendHero from 'components/pages/backend-platform/hero';
import HeroDemo from 'components/pages/realtime/hero-demo';
import {
  QueryBenefits,
  Setup,
  ReactiveApp,
  InsidePostgres,
} from 'components/pages/realtime/sections';
import Faq from 'components/shared/faq';
import LINKS from 'constants/links';
import { realtimePageContent as content } from 'constants/realtime-page-content';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';

export const metadata = {
  ...getMetadata(SEO_DATA.realtime),
  // Keep the prototype out of search indexes while it is in review.
  robots: { index: false, follow: false },
};

const RealtimePage = () => (
  <BackendPlatformPage>
    <BackendHero
      className="relative pt-46.5 pb-16 text-white md:pt-24"
      content={content.hero}
      headingClassName="max-w-220 leading-none"
      headingId="realtime-hero-heading"
      illustration={<HeroDemo />}
      testIdPrefix="realtime"
    />
    <QueryBenefits />
    <Setup />
    <ReactiveApp />
    <InsidePostgres />
    <div id="realtime-backend">
      <BackendServices currentProduct={LINKS.realtimePage} {...content.backendServices} />
      <BuiltForAgents
        id="realtime-built-for-agents"
        className="min-[1025px]:[&_h3]:min-h-20 max-[1025px]:[&_li]:border-t max-[1025px]:[&_li]:border-l-0 max-[1025px]:[&_li]:pt-6 max-[1025px]:[&_li]:pl-0 [&_li_p]:max-w-88 max-[1025px]:[&_li_p]:mt-5 max-[1025px]:[&_ul]:grid-cols-1 max-[1025px]:[&_ul]:gap-y-14 min-[1280px]:max-[1439px]:[&_ul]:gap-x-10"
        description={content.builtForAgents.description}
        items={content.builtForAgents.items}
      />
    </div>
    <Faq
      className="pt-20 pb-35 xl:pt-16 xl:pb-28 lg:pt-12 lg:pb-19 md:pt-10 md:pb-17 [&_p_code]:my-0 [&_p_code]:inline [&_p_code]:p-0 [&_p_code]:wrap-anywhere"
      items={content.faqItems}
      titleLines={['Your questions,', 'answered']}
      variant="lakebase"
    />
  </BackendPlatformPage>
);

export default RealtimePage;
