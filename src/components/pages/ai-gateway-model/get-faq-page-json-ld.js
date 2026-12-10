// FAQ answers are stored as HTML strings for the Faq component; schema.org wants
// plain text. Same flattening the pricing page uses.
export const htmlToText = (html) =>
  html
    .replace(/<\/(p|li|h3)>/g, '$& ')
    .replace(/<[^>]+>/g, '')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

const getFaqPageJsonLd = (faqItems) => ({
  '@type': 'FAQPage',
  mainEntity: faqItems.map(({ question, answer }) => ({
    '@type': 'Question',
    name: question,
    acceptedAnswer: { '@type': 'Answer', text: htmlToText(answer) },
  })),
});

export default getFaqPageJsonLd;
