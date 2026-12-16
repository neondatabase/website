/* eslint-disable react/prop-types */
import { notFound } from 'next/navigation';

import ExampleDetail from 'components/pages/examples/example-detail';
import JsonLd from 'components/shared/json-ld';
import VERCEL_URL from 'constants/base';
import {
  EXAMPLE_SERVICES,
  EXAMPLES_PATHNAME,
  examplePageHref,
  exampleSeoTitle,
} from 'constants/examples';
import { getExamples } from 'utils/examples';
import getMetadata from 'utils/get-metadata';

export const dynamicParams = false;

export function generateStaticParams() {
  return getExamples().map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const example = getExamples().find((item) => item.slug === slug);
  if (!example) return notFound();

  const pathname = examplePageHref(slug);

  return getMetadata({
    title: exampleSeoTitle(example),
    description: example.description,
    imagePath: `${VERCEL_URL}${pathname}/og`,
    pathname,
    type: 'article',
  });
}

const getJsonLd = (example) => {
  const pageUrl = `${VERCEL_URL}${examplePageHref(example.slug)}`;
  const neon = { '@type': 'Organization', name: 'Neon', url: VERCEL_URL };
  const about = example.services.map((id) => ({
    '@type': 'Thing',
    name: EXAMPLE_SERVICES[id].label,
    url: `${VERCEL_URL}${EXAMPLE_SERVICES[id].page || EXAMPLE_SERVICES[id].docs}`,
  }));

  const app = example.repoUrl
    ? {
        '@type': 'SoftwareSourceCode',
        codeRepository: example.repoUrl,
        ...(example.liveUrl && {
          targetProduct: { '@type': 'WebApplication', url: example.liveUrl },
        }),
      }
    : {
        '@type': 'WebApplication',
        url: example.liveUrl,
        applicationCategory: 'DeveloperApplication',
      };

  return {
    app: {
      '@context': 'https://schema.org',
      ...app,
      name: example.name,
      headline: example.title,
      description: example.description,
      image: `${VERCEL_URL}${example.image}`,
      mainEntityOfPage: pageUrl,
      author: neon,
      maintainer: neon,
      about,
    },
    breadcrumbs: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'Examples',
          item: `${VERCEL_URL}${EXAMPLES_PATHNAME}`,
        },
        { '@type': 'ListItem', position: 2, name: example.title, item: pageUrl },
      ],
    },
  };
};

const ExamplePage = async ({ params }) => {
  const { slug } = await params;
  const examples = getExamples();
  const index = examples.findIndex((item) => item.slug === slug);
  if (index === -1) return notFound();

  const example = examples[index];
  const related = (example.related ?? [])
    .map((relatedSlug) => examples.find((item) => item.slug === relatedSlug))
    .filter(Boolean);
  const jsonLd = getJsonLd(example);

  return (
    <>
      <JsonLd data={jsonLd.app} id="example-json-ld" />
      <JsonLd data={jsonLd.breadcrumbs} id="example-breadcrumbs-json-ld" />
      <ExampleDetail
        example={example}
        related={related}
        previous={examples[index - 1] ?? null}
        next={examples[index + 1] ?? null}
      />
    </>
  );
};

export default ExamplePage;
