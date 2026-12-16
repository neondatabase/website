import { Suspense } from 'react';

import Catalog from 'components/pages/examples/catalog';
import Hero from 'components/pages/examples/hero';
import Container from 'components/shared/container';
import CTANew from 'components/shared/cta-new';
import JsonLd from 'components/shared/json-ld';
import VERCEL_URL from 'constants/base';
import { examplePageHref } from 'constants/examples';
import LINKS from 'constants/links';
import SEO_DATA from 'constants/seo-data';
import { getExamples } from 'utils/examples';
import getMetadata from 'utils/get-metadata';

export const metadata = getMetadata(SEO_DATA.examples);

const ExamplesPage = () => {
  const examples = getExamples();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: SEO_DATA.examples.title,
    description: SEO_DATA.examples.description,
    url: `${VERCEL_URL}${LINKS.examples}`,
    publisher: { '@type': 'Organization', name: 'Neon' },
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: examples.map((example, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${VERCEL_URL}${examplePageHref(example.slug)}`,
        name: example.title,
      })),
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} id="examples-json-ld" />
      <Hero />
      <section className="mt-24 safe-paddings pb-8 xl:mt-20 lg:mt-16 md:mt-12">
        <Container size="1280">
          <Suspense>
            <Catalog examples={examples} />
          </Suspense>
        </Container>
      </section>
      <CTANew
        label="Get started"
        title="Build your own on Neon"
        description="Each example uses Neon services you can add to your own project. Sign up, then start from the example closest to what you're building."
        buttonText="Start building"
        buttonUrl={LINKS.signup}
        copyWrapperClassName="lg:max-w-[720px] md:max-w-none"
      />
    </>
  );
};

export default ExamplesPage;
