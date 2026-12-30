// Reads the <FaqItem> blocks of a markdown page, so a custom page can show the same FAQ
// as its .md version. Supports paragraphs and links, which is all these answers use.

const FAQ_ITEM_REGEX = /<FaqItem question="([^"]+)">\s*([\s\S]*?)\s*<\/FaqItem>/g;
const LINK_REGEX = /\[([^\]]+)\]\(([^)]+)\)/g;

const toHtml = (markdown) =>
  markdown
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${paragraph.replace(LINK_REGEX, '<a href="$2">$1</a>')}</p>`)
    .join('');

export default function getMarkdownFaqItems(content) {
  return [...content.matchAll(FAQ_ITEM_REGEX)].map(([, question, answer]) => ({
    question,
    answer: toHtml(answer),
    text: answer.replace(LINK_REGEX, '$1').replace(/\s+/g, ' '),
  }));
}
