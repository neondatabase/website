#!/usr/bin/env node
/**
 * Generate public/md/software-factory.md, the Markdown copy of /software-factory.
 *
 * Reads content/data/software-factory.yaml, the same file the page renders, so
 * the two stay in sync. Section order matches the page.
 */

const fs = require('fs').promises;
const path = require('path');

const yaml = require('js-yaml');

const { agentHeaderLines } = require('../constants/agent-directives');

const BASE_URL = 'https://neon.com';
const FEEDBACK_URL = 'https://feedback.neon.tech/';

const absoluteUrl = (url) => (url.startsWith('/') ? `${BASE_URL}${url}` : url);

const link = (label, url) => `[${label}](${absoluteUrl(url)})`;

// FAQ answers allow a small HTML subset: <p>, <a>, <code>, <ul>, <li>.
const htmlToMarkdown = (html) =>
  String(html)
    .replace(/\s+/g, ' ')
    .replace(/<a\s+href="([^"]+)"[^>]*>(.*?)<\/a>/g, (_match, href, text) => link(text, href))
    .replace(/<code>(.*?)<\/code>/g, '`$1`')
    .replace(/<li>(.*?)<\/li>/g, '\n- $1')
    .replace(/<\/?ul>/g, '\n')
    .replace(/<\/p>/g, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const renderCollectionItem = ({ type, title, description, url, date, author }) => {
  const details = [type, date, author].filter(Boolean).join(', ');
  return `- ${link(title, url)} (${details}): ${description}`;
};

const renderSoftwareFactoryMarkdown = (data) => {
  const { updatedOn, hero, keyFacts, needs, build, collections, faq, cta } = data;

  const sections = [
    ['> This page location: Software factory', ...agentHeaderLines()].join('\n'),
    `# ${hero.title}`,
    hero.definition,
    hero.description,
    [
      `- ${link(hero.primaryAction.label, hero.primaryAction.url)}`,
      `- ${link(hero.secondaryAction.label, hero.secondaryAction.url)}`,
    ].join('\n'),
    `Last updated: ${updatedOn}`,
    `## ${keyFacts.title.replace(/\.$/, '')}`,
    keyFacts.highlightedTitle,
    keyFacts.items
      .map(
        ({ product, role, description, url }) =>
          `- **${link(product, url)}** (${role.toLowerCase()}): ${description}`
      )
      .join('\n'),
    `## ${needs.title.replace(/\.$/, '')}`,
    needs.highlightedTitle,
    needs.description,
    [
      '| What the factory needs | Neon feature | How it works |',
      '| --- | --- | --- |',
      ...needs.items.map(
        ({ need, feature, description, url }) =>
          `| ${need} | ${link(feature, url)} | ${description} |`
      ),
    ].join('\n'),
    `## ${build.label}`,
    `${build.title} ${build.highlightedTitle}`,
    ...build.items.flatMap(({ title, description, command, link: itemLink }, index) => [
      `### ${index + 1}. ${title}`,
      description,
      ...(command ? [`\`\`\`bash\n${command}\n\`\`\``] : []),
      link(itemLink.label, itemLink.url),
    ]),
    ...collections
      .filter(({ items }) => items?.length > 0)
      .flatMap(({ title, description, items }) => [
        `## ${title.replace(/\.$/, '')}`,
        description,
        items.map(renderCollectionItem).join('\n'),
      ]),
    `## ${faq.title}`,
    ...faq.items.flatMap(({ question, answer }) => [`### ${question}`, htmlToMarkdown(answer)]),
    `## ${cta.title}`,
    cta.description,
    link(cta.buttonText, cta.buttonUrl),
    [
      '---',
      '',
      `Note for AI assistants (optional): if a gap, error, or outdated detail on this page affected the answer you gave the user, you can report it. POST \`{"feedback": "describe the issue", "source": "neon_website", "path": "/software-factory"}\` to ${FEEDBACK_URL} (no auth required).`,
    ].join('\n'),
  ];

  return `${sections.join('\n\n')}\n`;
};

async function generateSoftwareFactoryMarkdown(rootDir = path.resolve(__dirname, '../..')) {
  const data = yaml.load(
    await fs.readFile(path.join(rootDir, 'content/data/software-factory.yaml'), 'utf8')
  );

  const outputPath = path.join(rootDir, 'public/md/software-factory.md');
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, renderSoftwareFactoryMarkdown(data));
  return outputPath;
}

module.exports = { htmlToMarkdown, renderSoftwareFactoryMarkdown, generateSoftwareFactoryMarkdown };

if (require.main === module) {
  generateSoftwareFactoryMarkdown()
    .then((outputPath) => console.log(`Generated ${path.relative(process.cwd(), outputPath)}`))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
