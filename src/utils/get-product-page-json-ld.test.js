import { describe, expect, it } from 'vitest';

import getProductPageJsonLd, { htmlToText } from './get-product-page-json-ld';

const seo = {
  title: 'Example product | Neon',
  description: 'An example product page.',
  pathname: '/example',
};

describe('htmlToText', () => {
  it('strips tags, decodes entities, and keeps paragraphs apart', () => {
    expect(
      htmlToText('<p>It&#x27;s <a href="/docs">fast</a> &amp; cheap.</p><ul><li>One</li></ul>')
    ).toBe("It's fast & cheap. One");
  });
});

describe('getProductPageJsonLd', () => {
  it('returns a WebPage and FAQPage graph when the page has FAQs', () => {
    const jsonLd = getProductPageJsonLd({
      seo,
      updatedOn: '2026-12-21',
      faqItems: [{ question: 'What is it?', answer: '<p>An <code>example</code>.</p>' }],
    });

    expect(jsonLd['@context']).toBe('https://schema.org');
    const [webPage, faqPage] = jsonLd['@graph'];
    expect(webPage['@type']).toBe('WebPage');
    expect(webPage).not.toHaveProperty('@context');
    expect(webPage.dateModified).toBe('2026-12-21T00:00:00.000Z');
    expect(faqPage['@type']).toBe('FAQPage');
    expect(faqPage['@id']).toBe(`${webPage.url}#faq`);
    expect(faqPage.mainEntity).toEqual([
      {
        '@type': 'Question',
        name: 'What is it?',
        acceptedAnswer: { '@type': 'Answer', text: 'An example.' },
      },
    ]);
  });

  it('returns a plain WebPage when the page has no FAQs', () => {
    const jsonLd = getProductPageJsonLd({ seo });

    expect(jsonLd['@type']).toBe('WebPage');
    expect(jsonLd).not.toHaveProperty('@graph');
  });
});
