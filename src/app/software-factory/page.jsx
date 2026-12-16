import Build from 'components/pages/software-factory/build';
import Collections from 'components/pages/software-factory/collections';
import Faq from 'components/pages/software-factory/faq';
import Hero from 'components/pages/software-factory/hero';
import KeyFacts from 'components/pages/software-factory/key-facts';
import Needs from 'components/pages/software-factory/needs';
import CTANew from 'components/shared/cta-new';
import JsonLd from 'components/shared/json-ld';
import Layout from 'components/shared/layout';
import SEO_DATA from 'constants/seo-data';
import { softwareFactoryPageContent } from 'constants/software-factory-page-content';
import getMetadata from 'utils/get-metadata';
import getWebPageJsonLd from 'utils/get-web-page-json-ld';

export const metadata = getMetadata(SEO_DATA.softwareFactory);

const htmlToText = (html) =>
  html
    .replace(/<\/(p|li)>/g, '$& ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const { updatedOn, hero, build, collections, faq, keyFacts, needs, cta } =
  softwareFactoryPageContent;

const { '@context': context, ...webPage } = getWebPageJsonLd({
  ...SEO_DATA.softwareFactory,
  updatedOn,
});

const jsonLd = {
  '@context': context,
  '@graph': [
    webPage,
    {
      '@type': 'FAQPage',
      '@id': `${webPage.url}#faq`,
      name: faq.title,
      mainEntity: faq.items.map(({ id, question, answer }) => ({
        '@type': 'Question',
        url: `${webPage.url}#${id}`,
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: htmlToText(answer) },
      })),
    },
  ],
};

const SoftwareFactoryPage = () => (
  <Layout
    className="bg-black-pure"
    headerClassName="h-15! lg:h-14!"
    isHeaderSticky
    isHeaderStickyOverlay
  >
    <JsonLd data={jsonLd} id="software-factory-json-ld" />
    <Hero {...hero} />
    <Build {...build} />
    <Collections items={collections} />
    <Faq {...faq} updatedOn={updatedOn} />
    <KeyFacts {...keyFacts} />
    <Needs {...needs} />
    <CTANew {...cta} />
  </Layout>
);

export const dynamic = 'force-static';

export default SoftwareFactoryPage;
