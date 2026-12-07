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
import { getSoftwareFactoryData } from 'utils/api-local-data';
import getMetadata from 'utils/get-metadata';
import getWebPageJsonLd from 'utils/get-web-page-json-ld';

export const metadata = getMetadata(SEO_DATA.softwareFactory);

const htmlToText = (html) =>
  html
    .replace(/<\/(p|li)>/g, '$& ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// All content comes from content/data/software-factory.yaml. To add a blog post,
// template, or question, edit that file; this page does not need to change.
const SoftwareFactoryPage = () => {
  const { updatedOn, hero, keyFacts, needs, build, collections, faq, cta } =
    getSoftwareFactoryData();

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
        mainEntity: faq.items.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: htmlToText(answer) },
        })),
      },
    ],
  };

  return (
    <Layout
      className="bg-black-pure"
      headerClassName="h-15! lg:h-14!"
      isHeaderSticky
      isHeaderStickyOverlay
    >
      <JsonLd data={jsonLd} id="software-factory-json-ld" />
      <Hero {...hero} />
      <KeyFacts {...keyFacts} />
      <Needs {...needs} />
      <Build {...build} />
      <Collections items={collections} />
      <Faq {...faq} updatedOn={updatedOn} />
      <CTANew
        label={cta.label}
        title={cta.title}
        description={cta.description}
        buttonText={cta.buttonText}
        buttonUrl={cta.buttonUrl}
      />
    </Layout>
  );
};

export const dynamic = 'force-static';

export default SoftwareFactoryPage;
