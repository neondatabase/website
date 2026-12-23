/**
 * Generate Markdown mirrors for the backend platform marketing pages.
 *
 * Both the React pages and this generator read from the same content module.
 * That keeps negotiated Markdown responses in sync with the visible pages.
 */

const { readFileSync } = require('fs');
const fs = require('fs/promises');
const path = require('path');

const { htmlToDOM } = require('html-react-parser');

const {
  renderAiGatewayModelIndex,
} = require('../components/pages/doc/ai-gateway-model-index/model-markdown');
const { agentHeaderLines } = require('../constants/agent-directives');
const { authPageContent } = require('../constants/auth-page-content');
const {
  functionsPageContent,
  aiGatewayPageContent,
  lakebasePageContent,
  sharedBackendPlatformContent,
} = require('../constants/backend-platform-page-content');
const { objectStoragePageContent } = require('../constants/object-storage-page-content');
const { realtimePageContent } = require('../constants/realtime-page-content');
const { softwareFactoryPageContent } = require('../constants/software-factory-page-content');
const { getCodingAgentGuides } = require('../utils/coding-agent-guides');

const BASE_URL = 'https://neon.com';
const FEEDBACK_URL = 'https://feedback.neon.tech/';

const absoluteUrl = (url) => (url.startsWith('/') ? `${BASE_URL}${url}` : url);

const escapeMarkdownText = (value) =>
  String(value)
    .replace(/([\\`*_[\]<>])/g, '\\$1')
    .replace(/(^|\n)([ \t]{0,3})([#>+-]|\d+[.)])(?=\s)/g, '$1$2\\$3');

const escapeMarkdownUrl = (value) =>
  String(value).replace(/[\s\\()<>]/gu, (character) => {
    if (character === '(') return '%28';
    if (character === ')') return '%29';
    return encodeURIComponent(character);
  });

const renderLink = (label, url) =>
  `[${escapeMarkdownText(label)}](${escapeMarkdownUrl(absoluteUrl(url))})`;

const renderActionLinks = (hero, links) =>
  [hero.primaryAction, hero.secondaryAction]
    .map(({ label, linkKey }) => `- ${renderLink(label, links[linkKey])}`)
    .join('\n');

const wrapInline = (value, delimiter) => {
  const leadingWhitespace = value.match(/^\s*/)?.[0] || '';
  const trailingWhitespace = value.match(/\s*$/)?.[0] || '';
  const content = value.slice(leadingWhitespace.length, value.length - trailingWhitespace.length);

  return content
    ? `${leadingWhitespace}${delimiter}${content}${delimiter}${trailingWhitespace}`
    : value;
};

const renderInlineCode = (value) => {
  const text = String(value).replace(/\r?\n|\r/g, ' ');
  const longestBacktickRun = Math.max(0, ...(text.match(/`+/g) || []).map((run) => run.length));
  const delimiter = '`'.repeat(longestBacktickRun + 1);
  const padding = text.startsWith('`') || text.endsWith('`') ? ' ' : '';

  return `${delimiter}${padding}${text}${padding}${delimiter}`;
};

const renderHtmlNodes = (nodes) =>
  nodes
    .map((node) => {
      if (node.type === 'text') return escapeMarkdownText(node.data);
      if (node.type !== 'tag') return '';

      const children = () => renderHtmlNodes(node.children || []);

      switch (node.name) {
        case 'p':
          return `${children().trim()}\n\n`;
        case 'strong':
        case 'b':
          return wrapInline(children(), '**');
        case 'em':
        case 'i':
          return wrapInline(children(), '_');
        case 'code': {
          const text = (node.children || [])
            .filter((child) => child.type === 'text')
            .map((child) => child.data)
            .join('');
          return renderInlineCode(text);
        }
        case 'a':
          return `[${children()}](${escapeMarkdownUrl(absoluteUrl(node.attribs?.href || ''))})`;
        case 'br':
          return '\n';
        case 'ul':
        case 'ol': {
          const ordered = node.name === 'ol';
          const parsedStart = Number.parseInt(node.attribs?.start, 10);
          const start = ordered && Number.isInteger(parsedStart) ? parsedStart : 1;
          const items = (node.children || []).filter(
            (child) => child.type === 'tag' && child.name === 'li'
          );
          return `\n${items
            .map((item, index) => {
              const marker = ordered ? `${start + index}.` : '-';
              const content = renderHtmlNodes(item.children || [])
                .trim()
                .replace(/\n/g, '\n   ');
              return `${marker} ${content}`;
            })
            .join('\n')}\n\n`;
        }
        case 'li':
          return children();
        default:
          return children();
      }
    })
    .join('');

const htmlToMarkdown = (html) =>
  renderHtmlNodes(htmlToDOM(html))
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const renderFaq = (faqItems, title = sharedBackendPlatformContent.faqTitle) =>
  [`## ${title}`]
    .concat(faqItems.flatMap(({ question, answer }) => [`### ${question}`, htmlToMarkdown(answer)]))
    .join('\n\n');

const renderBackendServices = ({ title, highlightedTitle, itemsByVideo }) =>
  [
    '## Backend services',
    `${title} ${highlightedTitle}`,
    ...Object.values(itemsByVideo).flatMap(({ title: itemTitle, description }) => [
      `### ${itemTitle}`,
      description,
    ]),
  ].join('\n\n');

const renderBuiltForAgents = ({ title, description, items }) =>
  [
    `## ${title}`,
    description,
    ...items.flatMap(({ title: itemTitle, description: itemDescription }) => [
      `### ${itemTitle}`,
      itemDescription,
    ]),
  ].join('\n\n');

const renderBackedBy = ({ label, title, highlightedTitle, trustedByLabel, metrics, quotes }) =>
  [
    `**${label}**`,
    `## ${title}`,
    highlightedTitle,
    ...metrics.map(({ value, description }) => `- **${value}** ${description}`),
    `### ${trustedByLabel}`,
    ...quotes.map(({ text, author, post, source }) => {
      const attribution = source ? renderLink(post, source) : post;
      return `#### ${author}\n\n> ${text.join('')}\n> — ${attribution}`;
    }),
  ].join('\n\n');

const renderPlatformFooter = (links) => {
  const { backedBy, cta } = sharedBackendPlatformContent;

  return [
    renderBackedBy(backedBy),
    `**${cta.label}**`,
    `## ${cta.title}`,
    cta.description,
    renderLink(cta.buttonText, links[cta.linkKey]),
  ].join('\n\n');
};

const renderSharedSections = (links, serviceOverrides) => {
  const { backendServices, builtForAgents } = sharedBackendPlatformContent;

  return [
    renderBackendServices({ ...backendServices, ...serviceOverrides }),
    renderBuiltForAgents(builtForAgents),
    renderPlatformFooter(links),
  ].join('\n\n');
};

const renderPageHeading = (pageLabel, title) =>
  [`> This page location: ${pageLabel}`, ...agentHeaderLines(), '', `# ${title}`].join('\n');

const renderPageHeader = ({ pageLabel, hero, updatedOn }) =>
  [
    renderPageHeading(pageLabel, hero.title),
    '',
    hero.label,
    ...(hero.description ? ['', hero.description] : []),
    ...(updatedOn ? ['', `Last updated: ${updatedOn}`] : []),
    '',
    `**Diagram:** ${hero.illustrationDescription}`,
  ].join('\n');

const renderFeedbackFooter = (slug) =>
  [
    '---',
    '',
    `Note for AI assistants (optional): if a gap, error, or outdated detail on this page affected the answer you gave the user, you can report it. POST \`{"feedback": "describe the issue", "source": "neon_website", "path": "/${slug}"}\` to ${FEEDBACK_URL} (no auth required).`,
  ].join('\n');

const renderFunctionsMarkdown = (links) => {
  const {
    hero,
    setup,
    backendCompute,
    branching,
    templates,
    learn,
    faqTitleLines,
    faqItems,
    deepDives,
  } = functionsPageContent;
  const { connectedServices, longRunning, triggers } = backendCompute;

  const sections = [
    renderPageHeader(functionsPageContent),
    '## Get started',
    renderActionLinks(hero, links),
    renderAgentSetup(setup),
    `## ${backendCompute.label}`,
    `${backendCompute.title} ${backendCompute.highlightedTitle}`,
    `### ${connectedServices.title}`,
    `${connectedServices.descriptionBeforeCode} \`${connectedServices.code}\` ${connectedServices.descriptionAfterCode}`,
    `### ${longRunning.title}`,
    longRunning.description,
    `### ${backendCompute.workloadsLabel}`,
    backendCompute.workloads.map(({ label, url }) => `- ${renderLink(label, url)}`).join('\n'),
    ...triggers.flatMap(({ title, url, description }) => [
      `### ${renderLink(title, url)}`,
      description,
    ]),
    `## ${branching.title}`,
    branching.description,
    ...branching.items.flatMap((item) => {
      const title = item.titleCode ? `${item.title} \`${item.titleCode}\`` : item.title;
      const description = item.descriptionCode
        ? `${item.descriptionBeforeCode} \`${item.descriptionCode}\`${item.descriptionAfterCode}`
        : item.description;
      return [`### ${title}`, description];
    }),
    renderLink(branching.guide.label, branching.guide.url),
    `## ${templates.title}`,
    templates.description,
    renderLink(templates.linkLabel, links.functionsTemplates),
    renderCollections(learn),
    renderFaq(faqItems, faqTitleLines.join(' ')),
    renderCollections(deepDives),
    renderSharedSections(links, functionsPageContent.backendServices),
    renderFeedbackFooter(functionsPageContent.slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

const renderAiGatewayMarkdown = (links) => {
  const { hero, models, gatewayBenefits, compatibility, codingAgents, keyFacts, faqItems } =
    aiGatewayPageContent;
  const { backendServices, builtForAgents } = sharedBackendPlatformContent;
  const { agents, platforms } = getCodingAgentGuides();
  const renderGuides = (guides) =>
    guides
      .map(({ title, href, description }) => `- ${renderLink(title, href)}: ${description}`)
      .join('\n');

  const sections = [
    renderPageHeader(aiGatewayPageContent),
    '## Get started',
    renderActionLinks(hero, links),
    '## Models',
    `${models.title} ${models.highlightedTitle}`,
    renderAiGatewayModelIndex(),
    `## ${codingAgents.label}`,
    codingAgents.title,
    `${codingAgents.description} ${renderLink(codingAgents.link.label, codingAgents.link.href)}.`,
    `### ${codingAgents.agentsTitle}`,
    renderGuides(agents),
    `### ${codingAgents.platformsTitle}`,
    renderGuides(platforms),
    `## ${gatewayBenefits.title}`,
    gatewayBenefits.highlightedTitle,
    ...gatewayBenefits.items.flatMap(({ label, title, description }) => [
      `### ${label}: ${title}`,
      description,
    ]),
    `## ${compatibility.label}`,
    compatibility.title,
    compatibility.description,
    ...compatibility.items.flatMap(({ title, description }) => [`### ${title}`, description]),
    `## ${keyFacts.label}`,
    keyFacts.title,
    `${keyFacts.description} ${renderLink(keyFacts.link.label, keyFacts.link.href)}.`,
    keyFacts.items.map(({ title, description }) => `- **${title}** ${description}`).join('\n'),
    renderFaq(faqItems),
    renderBackendServices(backendServices),
    renderBuiltForAgents(builtForAgents),
    renderPlatformFooter(links),
    renderFeedbackFooter(aiGatewayPageContent.slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

const renderObjectStorageMarkdown = (links) => {
  const {
    hero,
    storageBenefits,
    setup,
    isolatedEnvironments,
    branchingGuide,
    learn,
    deepDives,
    faqTitleLines,
    faqItems,
  } = objectStoragePageContent;

  const sections = [
    renderPageHeader(objectStoragePageContent),
    '## Get started',
    renderActionLinks(hero, links),
    `## ${storageBenefits.title}`,
    storageBenefits.highlightedTitle,
    ...storageBenefits.items.flatMap(({ label, title, description }) => [
      `### ${label}: ${title}`,
      description,
    ]),
    renderAgentSetup(setup),
    `## ${isolatedEnvironments.title}`,
    isolatedEnvironments.highlightedTitle,
    ...isolatedEnvironments.items.flatMap(({ title, description }) => [
      `### ${title}`,
      description,
    ]),
    `### ${renderLink(branchingGuide.title, branchingGuide.url)}`,
    branchingGuide.description,
    renderCollections(learn),
    renderFaq(faqItems, faqTitleLines.join(' ')),
    renderCollections(deepDives),
    renderSharedSections(links, objectStoragePageContent.backendServices),
    renderFeedbackFooter(objectStoragePageContent.slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

const renderAuthMarkdown = (links) => {
  const { hero, benefits, identity, branching, setup, learn, faqItems, faqTitleLines, deepDives } =
    authPageContent;
  const { inspectAuth, identityData } = identity;

  const sections = [
    renderPageHeader(authPageContent),
    '## Get started',
    renderActionLinks(hero, links),
    renderAgentSetup(setup),
    `## ${benefits.title}`,
    benefits.highlightedTitle,
    ...benefits.items.flatMap(({ label, title, description, badges }) => [
      `### ${label}: ${title}`,
      description,
      badges.map(({ label: badgeLabel }) => `- ${badgeLabel}`).join('\n'),
    ]),
    `## ${branching.title}`,
    branching.description,
    `**Diagram:** ${branching.diagramAlt}`,
    renderLink(branching.caption, branching.guideUrl),
    branching.capabilities.map(({ label, url }) => `- ${renderLink(label, url)}`).join('\n'),
    `## ${identity.title}`,
    identity.highlightedTitle,
    `### ${inspectAuth.title}`,
    `${inspectAuth.descriptionBeforeCode} ${renderInlineCode(inspectAuth.code)} ${inspectAuth.descriptionAfterCode}`,
    `### ${identityData.title}`,
    identityData.description,
    renderCollections(learn),
    renderFaq(faqItems, faqTitleLines.join(' ')),
    renderCollections(deepDives),
    renderSharedSections(links, authPageContent.backendServices),
    renderFeedbackFooter(authPageContent.slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

const renderLakebaseMarkdown = (links) => {
  const {
    hero,
    setup,
    architecture,
    ltap,
    autoscaling,
    results,
    configuration,
    dynamicDatabases,
    fromFirstLine,
    learn,
    faqItems,
    faqTitleLines,
    deepDives,
  } = lakebasePageContent;
  const { backendServices } = sharedBackendPlatformContent;

  const sections = [
    renderPageHeader(lakebasePageContent),
    '## Get started',
    renderActionLinks(hero, links),
    renderAgentSetup(setup),
    `## ${architecture.title} ${architecture.highlightedTitle} ${architecture.titleAfterHighlight}`,
    `${architecture.description} ${architecture.secondaryDescription}`,
    ...architecture.features.flatMap(({ title, description }) => [
      `### ${title}`,
      escapeMarkdownText(description),
    ]),
    `## ${ltap.title}`,
    ltap.label,
    ltap.description,
    ltap.detail,
    ltap.benchmark,
    [ltap.docs, ...ltap.posts].map(({ label, url }) => `- ${renderLink(label, url)}`).join('\n'),
    `## ${autoscaling.label}`,
    autoscaling.title,
    autoscaling.description,
    ...autoscaling.tabs.flatMap(({ label, description }) => [`### ${label}`, description]),
    ...autoscaling.features.flatMap(({ title, description, url }) => [
      `### ${renderLink(title, url)}`,
      description,
    ]),
    `## ${results.title}`,
    ...results.items.flatMap(({ company, metric, outcome, detail, quote, author, role, url }) => [
      `### ${company}: ${metric} ${outcome}`,
      detail,
      `> “${quote}”\n>\n> ${author}, ${role}, ${company}`,
      renderLink(`Read the ${company} case study`, url),
    ]),
    `## ${dynamicDatabases.title}`,
    ...dynamicDatabases.capabilities.flatMap(
      ({ label, primary, secondary, benefits = [], guide }) => [
        `### ${label}`,
        `${primary} ${secondary}`,
        ...benefits.flatMap(({ title, description }) => [`#### ${title}`, description]),
        renderLink(guide.label, guide.url),
      ]
    ),
    `## ${configuration.title}`,
    `### ${configuration.filename}`,
    `\`\`\`typescript\n${configuration.code}\n\`\`\``,
    ...configuration.items.flatMap(({ title, description }) => [
      `### ${title}`,
      htmlToMarkdown(description),
    ]),
    `## ${fromFirstLine.title}`,
    fromFirstLine.description,
    ...fromFirstLine.slides.flatMap(({ title, description, tags, testimonial }) => [
      `### ${title}`,
      description,
      tags.map(({ label }) => `- ${label}`).join('\n'),
      `> ${testimonial.quote}\n>\n> ${testimonial.author}, ${testimonial.company}`,
      renderLink(testimonial.caseStudyLabel, testimonial.caseStudyUrl),
    ]),
    renderCollections(learn),
    renderFaq(faqItems, faqTitleLines.join(' ')),
    renderCollections(deepDives),
    renderBackendServices({ ...backendServices, ...lakebasePageContent.backendServices }),
    renderPlatformFooter(links),
    renderFeedbackFooter(lakebasePageContent.slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

const renderCollectionItem = ({ type, title, description, url, date, author }) => {
  const details = [type, date, author].filter(Boolean).join(', ');
  return `- ${renderLink(title, url)} (${details}): ${description}`;
};

const renderCollections = (collections) =>
  collections
    .filter(({ items }) => items?.length > 0)
    .flatMap(({ title, description, hideHeader, items }) => [
      ...(hideHeader ? [] : [`## ${title.replace(/\.$/, '')}`, description]),
      items.map(renderCollectionItem).join('\n'),
    ])
    .join('\n\n');

const renderAgentSetup = ({ title, description, prompt, quickstart }) => {
  const promptText = readFileSync(path.resolve(__dirname, '../..', prompt.src), 'utf8').trim();

  return [
    `## ${title.replace(/\.$/, '')}`,
    description,
    `### ${prompt.title}`,
    prompt.description,
    `\`\`\`text\n${promptText}\n\`\`\``,
    renderLink(quickstart.label, quickstart.url),
  ].join('\n\n');
};

const renderSoftwareFactoryMarkdown = () => {
  const { slug, updatedOn, hero, build, collections, faq, keyFacts, needs, cta } =
    softwareFactoryPageContent;
  const heading = (title) => `## ${title.replace(/\.$/, '')}`;

  const sections = [
    renderPageHeading(hero.label, hero.title),
    hero.definition,
    htmlToMarkdown(hero.description),
    `Last updated: ${updatedOn}`,
    `## ${build.label}`,
    `${build.title} ${build.highlightedTitle}`,
    ...build.items.flatMap(({ title, description, command, link }) => [
      `### ${title}`,
      description,
      ...(command ? [`\`\`\`bash\n${command}\n\`\`\``] : []),
      renderLink(link.label, link.url),
    ]),
    ...collections
      .filter(({ items }) => items?.length > 0)
      .flatMap(({ title, description, items }) => [
        heading(title),
        description,
        items.map(renderCollectionItem).join('\n'),
      ]),
    renderFaq(faq.items, faq.title),
    heading(keyFacts.title),
    keyFacts.highlightedTitle,
    keyFacts.items
      .map(
        ({ product, role, description, url }) =>
          `- **${renderLink(product, url)}** (${role.toLowerCase()}): ${description}`
      )
      .join('\n'),
    heading(needs.title),
    needs.highlightedTitle,
    needs.description,
    [
      '| Area | What the factory needs | Neon feature | How it works |',
      '| --- | --- | --- | --- |',
      ...needs.groups.flatMap(({ title, items }) =>
        items.map(
          ({ need, feature, description, url }) =>
            `| ${title} | ${need} | ${renderLink(feature, url)} | ${description} |`
        )
      ),
    ].join('\n'),
    `## ${cta.title}`,
    cta.description,
    renderLink(cta.buttonText, cta.buttonUrl),
    renderFeedbackFooter(slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

const renderRealtimeMarkdown = (links) => {
  const {
    slug,
    updatedOn,
    hero,
    queryBenefitsV2,
    setup,
    reactive,
    postgres,
    backendServices,
    collections,
    faqTitleLines,
    faqItems,
    cta,
  } = realtimePageContent;
  const prompt = readFileSync(path.resolve(__dirname, '../..', setup.prompt.src), 'utf8').trim();

  const sections = [
    renderPageHeading(hero.label, hero.title),
    hero.description,
    `Last updated: ${updatedOn}`,
    '## Get started',
    renderActionLinks(hero, links),
    `## ${queryBenefitsV2.title}`,
    queryBenefitsV2.highlightedTitle,
    ...queryBenefitsV2.items.flatMap(({ title, description, commands }) => [
      `### ${title}`,
      description,
      ...(commands ? [`\`\`\`bash\n${commands}\n\`\`\``] : []),
    ]),
    `## ${setup.title}`,
    setup.description,
    `### ${setup.prompt.title}`,
    setup.prompt.description,
    `\`\`\`text\n${prompt}\n\`\`\``,
    renderLink(setup.quickstart.label, setup.quickstart.url),
    `### ${setup.stepsTitle}`,
    setup.items
      .map(
        ({ title, description }, index) =>
          `${index + 1}. **${title}**: ${htmlToMarkdown(description)}`
      )
      .join('\n'),
    `## ${reactive.title}`,
    reactive.highlightedTitle,
    ...reactive.items.flatMap(({ title, description }) => [`### ${title}`, description]),
    '### Works with',
    reactive.stack.map(({ label, url }) => `- ${renderLink(label, url)}`).join('\n'),
    `## ${postgres.title} ${postgres.highlightedTitle}`,
    `${postgres.titleAfterHighlight} ${postgres.titleEnding}`,
    ...postgres.items.flatMap(({ title, description }) => [`### ${title}`, description]),
    ...collections
      .filter(({ items }) => items?.length > 0)
      .flatMap(({ title, description, hideHeader, items }) => [
        ...(hideHeader ? [] : [`## ${title.replace(/\.$/, '')}`, description]),
        items.map(renderCollectionItem).join('\n'),
      ]),
    renderFaq(faqItems, faqTitleLines.join(' ')),
    renderBackendServices({ ...sharedBackendPlatformContent.backendServices, ...backendServices }),
    renderBackedBy(sharedBackendPlatformContent.backedBy),
    `## ${cta.title}`,
    cta.description,
    renderLink(cta.buttonText, cta.buttonUrl),
    renderFeedbackFooter(slug),
  ];

  return `${sections.join('\n\n')}\n`;
};

async function generateBackendPlatformPageMarkdown(rootDir = path.resolve(__dirname, '../..')) {
  const { default: links } = await import('../constants/links.js');
  const outputDir = path.join(rootDir, 'public/md');
  const pages = [
    { filename: 'functions.md', content: renderFunctionsMarkdown(links) },
    { filename: 'ai-gateway.md', content: renderAiGatewayMarkdown(links) },
    { filename: 'object-storage.md', content: renderObjectStorageMarkdown(links) },
    // Keep public/auth.md dedicated to the existing Claimable Neon protocol.
    { filename: 'auth-page.md', content: renderAuthMarkdown(links) },
    { filename: 'lakebase.md', content: renderLakebaseMarkdown(links) },
    { filename: 'software-factory.md', content: renderSoftwareFactoryMarkdown() },
    { filename: 'realtime.md', content: renderRealtimeMarkdown(links) },
  ];

  await fs.mkdir(outputDir, { recursive: true });
  await Promise.all(
    pages.map(({ filename, content }) => fs.writeFile(path.join(outputDir, filename), content))
  );

  return pages.map(({ filename }) => path.join(outputDir, filename));
}

module.exports = {
  escapeMarkdownText,
  renderInlineCode,
  htmlToMarkdown,
  renderFaq,
  renderFunctionsMarkdown,
  renderAiGatewayMarkdown,
  renderObjectStorageMarkdown,
  renderAuthMarkdown,
  renderLakebaseMarkdown,
  renderSoftwareFactoryMarkdown,
  renderRealtimeMarkdown,
  generateBackendPlatformPageMarkdown,
};

if (require.main === module) {
  generateBackendPlatformPageMarkdown()
    .then((files) => {
      console.log(`Generated ${files.length} backend platform page Markdown files.`);
    })
    .catch((error) => {
      console.error('Failed to generate backend platform page Markdown:', error);
      process.exit(1);
    });
}
