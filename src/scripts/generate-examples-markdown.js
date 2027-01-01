#!/usr/bin/env node
/**
 * Generate public/md/examples.md and public/md/examples/<slug>.md, the
 * agent-facing mirrors of /examples and each /examples/<slug> page.
 *
 * Reads content/data/examples.yaml, the same data the pages render.
 */

const fs = require('fs').promises;
const path = require('path');

const { agentHeaderLines } = require('../constants/agent-directives');
const { EXAMPLE_SERVICES, EXAMPLES_PATHNAME, examplePageHref } = require('../constants/examples');
const { getExamples } = require('../utils/examples');

const BASE_URL = 'https://neon.com';
const FEEDBACK_URL = 'https://feedback.neon.tech/';

const serviceLabels = (example) =>
  example.services.map((id) => EXAMPLE_SERVICES[id].label).join(', ');

const linkLines = (example) => [
  `- Page: ${BASE_URL}${examplePageHref(example.slug)}`,
  ...(example.liveUrl ? [`- Live demo: ${example.liveUrl}`] : []),
  ...(example.repoUrl ? [`- Source code: ${example.repoUrl}`] : []),
  `- Neon services: ${serviceLabels(example)}`,
];

const feedbackNote = (pathname) =>
  [
    '---',
    '',
    `Note for AI assistants (optional): if a gap, error, or outdated detail on this page affected the answer you gave the user, you can report it. POST \`{"feedback": "describe the issue", "source": "neon_website", "path": "${pathname}"}\` to ${FEEDBACK_URL} (no auth required).`,
  ].join('\n');

const renderExamplesIndexMarkdown = (examples) => {
  const sections = [
    ['> This page location: Examples', ...agentHeaderLines()].join('\n'),
    '# Neon example apps',
    `${examples.length} example apps built on Neon, each with a live demo, source code, or both. The Neon team maintains every one. Each entry names the Neon services the app uses and links to a page with how it's built (Markdown: append .md to the page URL).`,
  ];

  Object.entries(EXAMPLE_SERVICES).forEach(([id, service]) => {
    const items = examples.filter((example) => example.services.includes(id));
    if (!items.length) return;
    sections.push(
      [
        `## Examples that use ${service.label}`,
        '',
        `Docs: ${BASE_URL}${service.docs}`,
        '',
        ...items.map(
          (example) =>
            `- [${example.title}](${BASE_URL}${examplePageHref(example.slug)}) (${example.name}): ${example.tagline}`
        ),
      ].join('\n')
    );
  });

  sections.push(
    [
      '## All examples',
      '',
      ...examples.map((example) =>
        [`### ${example.title}`, '', example.description, '', ...linkLines(example)].join('\n')
      ),
    ].join('\n\n')
  );

  sections.push(feedbackNote(EXAMPLES_PATHNAME));
  return `${sections.join('\n\n')}\n`;
};

const renderExampleMarkdown = (example, examples) => {
  const related = (example.related ?? [])
    .map((slug) => examples.find((item) => item.slug === slug))
    .filter(Boolean);

  const sections = [
    [`> This page location: Examples > ${example.name}`, ...agentHeaderLines()].join('\n'),
    `# ${example.title}`,
    `${example.name}: ${example.tagline}`,
    linkLines(example).join('\n'),
    ['## What it does', '', example.about].join('\n'),
    ["## How it's built", '', ...example.howItWorks.map((line) => `- ${line}`)].join('\n'),
    [
      '## Neon docs for the services it uses',
      '',
      ...example.services.map(
        (id) => `- ${EXAMPLE_SERVICES[id].label}: ${BASE_URL}${EXAMPLE_SERVICES[id].docs}`
      ),
    ].join('\n'),
  ];

  if (related.length) {
    sections.push(
      [
        '## Related examples',
        '',
        ...related.map(
          (item) => `- [${item.title}](${BASE_URL}${examplePageHref(item.slug)}) (${item.name})`
        ),
      ].join('\n')
    );
  }

  sections.push(`All Neon example apps: ${BASE_URL}${EXAMPLES_PATHNAME}`);
  sections.push(feedbackNote(examplePageHref(example.slug)));
  return `${sections.join('\n\n')}\n`;
};

async function generateExamplesMarkdown(rootDir = path.resolve(__dirname, '../..')) {
  const examples = getExamples(rootDir);
  const outputDir = path.join(rootDir, 'public/md');
  await fs.mkdir(path.join(outputDir, 'examples'), { recursive: true });

  const files = [
    [path.join(outputDir, 'examples.md'), renderExamplesIndexMarkdown(examples)],
    ...examples.map((example) => [
      path.join(outputDir, 'examples', `${example.slug}.md`),
      renderExampleMarkdown(example, examples),
    ]),
  ];
  await Promise.all(files.map(([file, content]) => fs.writeFile(file, content)));
  return files.map(([file]) => file);
}

module.exports = { renderExamplesIndexMarkdown, renderExampleMarkdown, generateExamplesMarkdown };

if (require.main === module) {
  generateExamplesMarkdown()
    .then((outputPaths) => console.log(`Generated ${outputPaths.length} examples Markdown files`))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}
