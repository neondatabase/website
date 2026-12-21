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
import Collections from 'components/pages/software-factory/collections';
import Faq from 'components/shared/faq';
import JsonLd from 'components/shared/json-ld';
import LINKS from 'constants/links';
import { realtimePageContent as content } from 'constants/realtime-page-content';
import SEO_DATA from 'constants/seo-data';
import getMetadata from 'utils/get-metadata';
import getWebPageJsonLd from 'utils/get-web-page-json-ld';

export const metadata = {
  ...getMetadata(SEO_DATA.realtime),
  // Keep the prototype out of search indexes while it is in review.
  robots: { index: false, follow: false },
};

const htmlToText = (html) =>
  html
    .replace(/<\/(p|li)>/g, '$& ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

const { '@context': context, ...webPage } = getWebPageJsonLd({
  ...SEO_DATA.realtime,
  updatedOn: content.updatedOn,
});

const jsonLd = {
  '@context': context,
  '@graph': [
    webPage,
    {
      '@type': 'FAQPage',
      '@id': `${webPage.url}#faq`,
      mainEntity: content.faqItems.map(({ question, answer }) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: htmlToText(answer) },
      })),
    },
  ],
};

const RealtimePage = () => (
  <BackendPlatformPage ctaContent={content.cta}>
    <JsonLd data={jsonLd} id="realtime-json-ld" />
    <BackendHero
      className="relative pt-46.5 pb-16 text-white md:pt-24"
      content={content.hero}
      headingClassName="max-w-220 leading-none"
      headingId="realtime-hero-heading"
      illustration={<HeroDemo />}
      logos={[]}
      testIdPrefix="realtime"
    />
    <QueryBenefits />
    <Setup />
    <ReactiveApp />
    <InsidePostgres />
    <Collections items={content.collections} />
    <Faq
      className="py-20 xl:py-16 lg:py-12 md:py-10 [&_p_a]:underline [&_p_a]:underline-offset-2 [&_p_code]:my-0 [&_p_code]:inline [&_p_code]:p-0 [&_p_code]:wrap-anywhere"
      items={content.faqItems}
      titleLines={['Your questions,', 'answered']}
      updatedOn={content.updatedOn}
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
