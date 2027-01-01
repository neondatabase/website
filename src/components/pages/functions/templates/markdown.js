import { renderReadmeMarkdown } from 'components/pages/functions/templates/template-readme/readme-markdown';
import { totalWeeklyInstalls } from 'components/pages/functions/templates/weekly-installs/summary';
import LINKS from 'constants/links';
import {
  REGISTRY_COMMUNITY_CATEGORY,
  REGISTRY_FIRST_PARTY_CATEGORY,
  REGISTRY_PARTNER_CATEGORY,
  hasRegistryEnvironmentRequirements,
  isInlineCodeSafe,
  isPythonRegistryTemplate,
  registryCategoryIds,
  registryCategoryLabel,
  registryEnvironmentRequiredLabel,
  registryLanguageLabel,
  registryProviderLabel,
  registrySourceUrl,
  registryTemplateCategories,
  registryTemplateFeatures,
  registryTemplateFilters,
  registryTemplateLanguage,
  registryTemplatePageHref,
  registryTemplateSource,
  registryTemplateSourceUrl,
  registryWebsiteUrl,
} from 'utils/function-registry';

const BASE_URL = 'https://neon.com';
const FEEDBACK_URL = 'https://feedback.neon.tech/';

const absoluteUrl = (path) => (path.startsWith('/') ? `${BASE_URL}${path}` : path);

const escapeText = (value) =>
  String(value)
    .replace(/\r?\n|\r/g, ' ')
    .replace(/([\\`*_[\]<>{}])/g, '\\$1');

const escapeTableCell = (value) => escapeText(value).replace(/\|/g, '\\|');

const header = (location) =>
  [
    `> This page location: ${location}`,
    '> Full Neon documentation index: https://neon.com/docs/llms.txt',
  ].join('\n');

const feedbackFooter = (path) =>
  [
    '---',
    '',
    `Note for AI assistants (optional): if a gap, error, or outdated detail on this page affected the answer you gave the user, you can report it. POST \`{"feedback": "describe the issue", "source": "neon_website", "path": "${path}"}\` to ${FEEDBACK_URL} (no auth required).`,
  ].join('\n');

const installCommandFor = (id) => `neon functions new ${id}`;

const builtByLine = (template) => {
  const provider = escapeText(registryProviderLabel(template) || 'Neon');
  const website = registryWebsiteUrl(template.website);
  return website ? `[${provider}](${website})` : provider;
};

const SOURCE_DESCRIPTIONS = {
  [REGISTRY_FIRST_PARTY_CATEGORY]: 'maintained by Neon',
  [REGISTRY_PARTNER_CATEGORY]: 'written by a company Neon works with closely',
  [REGISTRY_COMMUNITY_CATEGORY]: 'written by the community',
};

const sourceLine = (template) => {
  const source = registryTemplateSource(template);
  return source && `- ${registryCategoryLabel(source)}: ${SOURCE_DESCRIPTIONS[source]}`;
};

const categoriesLine = (template) =>
  registryTemplateCategories(template).map(registryCategoryLabel).join(', ');

const featureLink = ({ label, href }) =>
  href ? `[${escapeText(label)}](${absoluteUrl(href)}.md)` : escapeText(label);

const builtWithLine = (template) =>
  registryTemplateFeatures(template)
    .map((feature) =>
      feature.types.length > 0
        ? `${featureLink(feature)} (${feature.types.map(featureLink).join(', ')})`
        : featureLink(feature)
    )
    .join(', ');

const languageLine = (template) =>
  `- Language: ${registryLanguageLabel(registryTemplateLanguage(template))}`;

const installsLine = (totals) =>
  totals?.installs > 0 &&
  `- Installs: ${totals.installs.toLocaleString('en-US')} all time, counted since ${totals.since}`;

const totalInstalls = (rows) =>
  rows.length > 0 && { installs: totalWeeklyInstalls(rows), since: rows[0].weekStart };

const templateFacts = (template, totals) => {
  const categories = categoriesLine(template);
  return [
    `- Built by: ${builtByLine(template)}`,
    languageLine(template),
    categories && `- Categories: ${categories}`,
    installsLine(totals),
    `- Install: \`${installCommandFor(template.id)}\``,
  ].filter(Boolean);
};

export const renderTemplatesIndexMarkdown = (templates, installTotals = new Map()) => {
  const categories = registryTemplateFilters(templates, registryCategoryIds(templates)).slice(1);

  return [
    header('Functions > Templates'),
    '# Templates for Neon Functions',
    'Open-source functions you add to a Neon project with one command.',
    [
      'To add a template to your project, run this with the latest Neon CLI:',
      '',
      '```bash',
      'neon functions new <id>',
      '```',
    ].join('\n'),
    categories.length > 0 &&
      [
        '## Categories',
        '',
        ...categories.map(
          ({ id, label, count }) =>
            `- [${escapeText(label)}](${absoluteUrl(`${LINKS.functionsTemplates}?category=${id}`)}): ${count}`
        ),
      ].join('\n'),
    [
      `## Templates (${templates.length})`,
      ...templates.map((template) =>
        [
          `### [${escapeText(template.title)}](${absoluteUrl(registryTemplatePageHref(template.id))}.md)`,
          '',
          escapeText(template.description),
          '',
          ...templateFacts(template, installTotals.get(template.id)),
        ].join('\n')
      ),
    ].join('\n\n'),
    [
      '## More',
      '',
      `- [Use function templates](${absoluteUrl(LINKS.functionsTemplatesDocs)}.md)`,
      `- [Contribute a function template](${absoluteUrl(LINKS.functionsRegistry)}.md)`,
      `- [Catalog index (registry.json)](${registrySourceUrl('registry.json')})`,
      `- [Neon Functions overview](${BASE_URL}/docs/compute/functions/overview.md)`,
    ].join('\n'),
    feedbackFooter(LINKS.functionsTemplates),
  ]
    .filter(Boolean)
    .join('\n\n');
};

const renderEnvironmentTable = (environment) => {
  const showRequired = hasRegistryEnvironmentRequirements(environment);
  return [
    showRequired ? '| Variable | Description | Required |' : '| Variable | Description |',
    showRequired ? '| --- | --- | --- |' : '| --- | --- |',
    ...environment.map(({ name, description, required }) => {
      const cells = [`\`${name}\``, escapeTableCell(description ?? '')];
      if (showRequired) cells.push(registryEnvironmentRequiredLabel(required));
      return `| ${cells.join(' | ')} |`;
    }),
  ].join('\n');
};

const renderOperation = (operation, installCommand) => {
  const title = `### ${escapeText(operation.title)}${operation.recommended ? ' (recommended)' : ''}`;
  const facts = [
    isInlineCodeSafe(operation.route) && `- Route: \`${operation.route}\``,
    operation.id &&
      isInlineCodeSafe(operation.id) &&
      `- Install only this operation: \`${installCommand} --operation ${operation.id}\``,
  ].filter(Boolean);

  return [
    title,
    '',
    escapeText(operation.description),
    ...(facts.length ? ['', ...facts] : []),
  ].join('\n');
};

const RUN_LOCALLY = `run it locally with [\`neon dev\`](${BASE_URL}/docs/cli/dev.md) first, and deploy it to a branch with [\`neon deploy\`](${BASE_URL}/docs/compute/functions/deploy.md) once it works.`;

// `neon dev` doesn't run Python functions, so a Python template runs on its framework's server.
const RUN_PYTHON_LOCALLY = `run the app locally with your framework's own server, such as uvicorn, because [\`neon dev\`](${BASE_URL}/docs/cli/dev.md) doesn't run [Python functions](${absoluteUrl(LINKS.functionsPython)}.md). Deploy it to a branch with [\`neon deploy\`](${BASE_URL}/docs/compute/functions/deploy.md) to test it on Neon.`;

const runInstructions = (template) =>
  isPythonRegistryTemplate(template) ? RUN_PYTHON_LOCALLY : RUN_LOCALLY;

const renderOperationList = (operations, installCommand) =>
  operations.map((operation) => renderOperation(operation, installCommand)).join('\n\n');

export const renderTemplateMarkdown = ({
  template,
  previous = null,
  next = null,
  readme = null,
  installs = [],
}) => {
  const installCommand = installCommandFor(template.id);
  const operations = template.operations ?? [];
  const environment = (template.environment ?? []).filter((item) => isInlineCodeSafe(item.name));
  const showRequired = hasRegistryEnvironmentRequirements(environment);
  const pagePath = registryTemplatePageHref(template.id);
  const sourceUrl = registryTemplateSourceUrl(template);

  const renderedReadme =
    readme &&
    renderReadmeMarkdown({
      ...readme,
      blocks: {
        environment: environment.length > 0 && renderEnvironmentTable(environment),
        operations: operations.length > 0 && renderOperationList(operations, installCommand),
      },
    });
  const readmeHas = (block) => Boolean(renderedReadme?.used.has(block));

  const related = [
    template.id === 'software-factory' &&
      `- [How to build a software factory](${absoluteUrl(LINKS.softwareFactory)}.md)`,
    previous &&
      `- Previous: [${escapeText(previous.title)}](${absoluteUrl(registryTemplatePageHref(previous.id))}.md)`,
    next &&
      `- Next: [${escapeText(next.title)}](${absoluteUrl(registryTemplatePageHref(next.id))}.md)`,
    `- [All templates](${absoluteUrl(LINKS.functionsTemplates)}.md)`,
    sourceUrl && `- [Template source](${sourceUrl})`,
    `- [Use function templates](${absoluteUrl(LINKS.functionsTemplatesDocs)}.md)`,
    `- [Contribute a function template](${absoluteUrl(LINKS.functionsRegistry)}.md)`,
  ].filter(Boolean);

  return [
    header(`Functions > Templates > ${escapeText(template.title)}`),
    `# ${escapeText(template.title)}`,
    escapeText(template.description),
    [
      sourceLine(template),
      `- Built by: ${builtByLine(template)}`,
      languageLine(template),
      categoriesLine(template) && `- Categories: ${categoriesLine(template)}`,
      builtWithLine(template) && `- Built with: ${builtWithLine(template)}`,
      installsLine(totalInstalls(installs)),
    ]
      .filter(Boolean)
      .join('\n'),
    ['## Install', '', '```bash', installCommand, '```'].join('\n'),
    renderedReadme && `## About this template\n\n${renderedReadme.markdown}`,
    operations.length > 0 &&
      !readmeHas('operations') &&
      [
        '## What this function exposes',
        'After you deploy, call these paths on the function URL.',
        renderOperationList(operations, installCommand),
      ].join('\n\n'),
    !renderedReadme &&
      (operations.length === 0
        ? `## What it does\n\nThis template has a single handler and no named operations, so it's a starting point for your own code. To try it, ${runInstructions(template)}`
        : `## Run it\n\nInstalling a template doesn't deploy it, so ${runInstructions(template)}`),
    environment.length > 0 &&
      !readmeHas('environment') &&
      [
        '## Environment variables',
        '',
        `The CLI declares these variables in \`neon.ts\` and adds them to \`.env.example\` without values, so you need to fill ${showRequired ? 'in the required ones' : 'them in'} before you run the function.`,
        '',
        renderEnvironmentTable(environment),
      ].join('\n'),
    ['## Related', '', ...related].join('\n'),
    feedbackFooter(pagePath),
  ]
    .filter(Boolean)
    .join('\n\n');
};
