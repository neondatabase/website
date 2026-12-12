import BackendPlatformPage from 'components/pages/backend-platform/backend-platform-page';
import BackendServices from 'components/pages/backend-platform/backend-services';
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
  <BackendPlatformPage ctaContent={content.cta}>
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
    <Faq
      className="py-20 xl:py-16 lg:py-12 md:py-10 [&_p_code]:my-0 [&_p_code]:inline [&_p_code]:p-0 [&_p_code]:wrap-anywhere"
      items={content.faqItems}
      titleLines={['Your questions,', 'answered']}
      variant="lakebase"
    />
    <div id="realtime-backend">
      <BackendServices
        className="pt-20 xl:pt-16 lg:pt-12 md:pt-10"
        currentProduct={LINKS.realtimePage}
        {...content.backendServices}
      />
    </div>
  </BackendPlatformPage>
);

export default RealtimePage;
