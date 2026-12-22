import getWebPageJsonLd from 'utils/get-web-page-json-ld';

const ENTITIES = {
  '&#x27;': "'",
  '&#39;': "'",
  '&quot;': '"',
  '&lt;': '<',
  '&gt;': '>',
  '&nbsp;': ' ',
  '&amp;': '&',
};

export const htmlToText = (html) =>
  html
    .replace(/<\/(p|li|h[1-6])>/g, '$& ')
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;|&quot;|&lt;|&gt;|&nbsp;|&amp;/g, (entity) => ENTITIES[entity])
    .replace(/\s+/g, ' ')
    .trim();

export default function getProductPageJsonLd({ seo, updatedOn, faqItems = [] }) {
  const { '@context': context, ...webPage } = getWebPageJsonLd({ ...seo, updatedOn });

  if (!faqItems.length) return { '@context': context, ...webPage };

  return {
    '@context': context,
    '@graph': [
      webPage,
      {
        '@type': 'FAQPage',
        '@id': `${webPage.url}#faq`,
        mainEntity: faqItems.map(({ question, answer }) => ({
          '@type': 'Question',
          name: question,
          acceptedAnswer: { '@type': 'Answer', text: htmlToText(answer) },
        })),
      },
    ],
  };
}
