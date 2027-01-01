import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import matter from 'gray-matter';
import { describe, it, expect, vi } from 'vitest';

import { AGENT_PLATFORM_NOTE, AGENT_SKILLS_NOTE } from '../constants/agent-directives.js';
import {
  GENERATED_PAGE_MARKDOWN_PATHS,
  STANDALONE_PAGE_MARKDOWN_SOURCES,
} from '../constants/content';
import { SPONSORED_PROJECTS } from '../constants/sponsored-projects.js';

import {
  processFile,
  processStandalonePages,
  generateRouteIndex,
  buildNavigationMap,
  buildNavigationFooter,
  buildPageHeader,
  addNavigationContext,
  stripNavigationContext,
} from './process-md-for-llms.js';

describe('Standalone page markdown', () => {
  it('serves every standalone page from its generated markdown path', () => {
    for (const route of Object.keys(STANDALONE_PAGE_MARKDOWN_SOURCES)) {
      expect(GENERATED_PAGE_MARKDOWN_PATHS[route]).toBe(`/md/${route}.md`);
    }
  });

  it('writes each standalone page to public/md with the page header', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'standalone-page-'));
    await fs.mkdir(path.join(root, 'content/pages'), { recursive: true });
    await fs.writeFile(
      path.join(root, 'content/pages/example.md'),
      '---\ntitle: Example page\nsummary: A short summary.\n---\n\n## Section\n\nBody text.\n'
    );

    const written = await processStandalonePages({ example: 'content/pages/example.md' }, root);
    const output = await fs.readFile(path.join(root, 'public/md/example.md'), 'utf-8');

    expect(written).toEqual([path.join(root, 'public/md/example.md')]);
    expect(output).toContain('> Summary: A short summary.');
    expect(output).toContain('# Example page');
    expect(output).toContain('## Section');
  });

  it('converts the real /platforms page', async () => {
    const { content } = await processFile(
      STANDALONE_PAGE_MARKDOWN_SOURCES.platforms,
      'https://neon.com/platforms',
      process.cwd()
    );

    expect(content).toContain('# Embedded Postgres');
    expect(content).not.toContain('<DetailIconCards');
  });
});

// Test actual file conversion - the important stuff
describe('MDX to Markdown Conversion', () => {
  // Test a real file from the repo
  describe('Real file conversion', () => {
    it('should convert prisma.md without errors', async () => {
      const inputPath = 'content/docs/guides/prisma.md';
      const pageUrl = 'https://neon.com/docs/guides/prisma';

      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      // Should have title from frontmatter
      expect(result).toContain('# Connect from Prisma to Neon');

      // Should have converted the PromptBlock to the prompt's text
      expect(result).toContain('Connect my Prisma app to Neon.');

      // Should NOT have raw MDX components
      expect(result).not.toContain('<PromptBlock');
      expect(result).not.toContain('<Steps');
      expect(result).not.toContain('<NeedHelp');

      // Should have absolute URLs
      expect(result).toContain('https://neon.com/docs/');
      expect(result).not.toMatch(/\]\(\/docs\//); // No relative /docs/ links
    });

    it('should convert nextjs.md with CodeTabs', async () => {
      const inputPath = 'content/docs/guides/nextjs.md';
      const pageUrl = 'https://neon.com/docs/guides/nextjs';

      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      // Should have converted CodeTabs to bold labels
      expect(result).toContain('**node-postgres**');
      expect(result).toContain('**postgres.js**');
      expect(result).toContain('**Neon serverless driver**');

      // Should NOT have raw CodeTabs
      expect(result).not.toContain('<CodeTabs');
      expect(result).not.toContain('</CodeTabs>');
    });

    it('should load FeatureBeta shared content', async () => {
      const inputPath = 'content/docs/workflows/data-anonymization.md';
      const pageUrl = 'https://neon.com/docs/workflows/data-anonymization';
      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      // FeatureBeta should be replaced with its content (an Admonition)
      expect(result).toContain('**Note:**');
      expect(result).toContain('This feature is in beta');
      expect(result).not.toContain('<FeatureBeta');
    });

    it('should expand AzureRegionsDeprecation shared content', async () => {
      const inputPath = 'content/docs/introduction/regions.md';
      const pageUrl = 'https://neon.com/docs/introduction/regions';
      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      expect(result).toContain('Azure regions');
      expect(result).toContain('You can no longer create new projects in Azure regions');
      expect(result).not.toContain('<AzureRegionsDeprecation');
    });

    it('should unwrap QuoteBlocksWrapper and preserve all quotes', async () => {
      const inputPath = 'content/pages/use-cases/unused/dev-test.md';
      const pageUrl = 'https://neon.com/use-cases/dev-test';
      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      expect(result).not.toContain('<QuoteBlocksWrapper');
      expect(result).not.toContain('</QuoteBlocksWrapper>');
      expect(result).toContain('Jonathan Reyes');
      expect(result).toContain('Léonard Henriquez');
      expect(result).toContain('Alex Co');
    });

    it('should convert TwoColumnLayout in reference docs', async () => {
      const inputPath = 'content/docs/auth/reference/nextjs-server.md';
      const pageUrl = 'https://neon.com/docs/auth/reference/nextjs-server';
      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      // TwoColumnLayout.Item should become headings
      expect(result).toContain('## Installation');
      expect(result).toContain('## Environment variables');

      // TwoColumnLayout.Item with method should show method signature
      expect(result).toContain('## createNeonAuth()');
      expect(result).toContain('Method: `createNeonAuth(config)`');

      // Should NOT have raw TwoColumnLayout
      expect(result).not.toContain('<TwoColumnLayout');
    });

    it('should render both AI Gateway model groups with links to accurate quickstarts', async () => {
      // The interactive catalog lives on the AI Gateway landing page (overview).
      const inputPath = 'content/docs/ai-gateway/overview.md';
      const pageUrl = 'https://neon.com/docs/ai-gateway/overview';
      const projectRoot = process.cwd();

      const { content: result } = await processFile(inputPath, pageUrl, projectRoot);

      // Both tabs are served as static sections (not just the interactive widget)
      expect(result).toContain('### Text models');
      expect(result).toContain('### Image models');
      expect(result).not.toContain('<AiGatewayModelIndex');

      // Per-provider tables render under each tab
      expect(result).toContain('#### OpenAI');
      expect(result).toContain('`gpt-5-5`');
      expect(result).toContain('[GPT-5.5](https://neon.com/docs/ai-gateway/models/gpt-5-5.md)');

      // Examples differ by model, so the index links to generated detail pages
      // instead of advertising a generic snippet that may not work.
      expect(result).toContain(
        'Select a linked model for code examples matched to its measured AI Gateway capabilities.'
      );
      // Every cataloged model is currently served, so no "not available" note renders.
      expect(result).not.toContain('Verified code examples are not currently available for:');
      expect(result).toContain(
        'Select a linked model for image-generation examples matched to that model.'
      );
      expect(result).not.toContain('__MODEL_ID__');
    });
  });

  // Test specific component conversions with inline MDX
  describe('Component conversions', () => {
    // Helper to process inline MDX content
    async function processInlineMdx(mdxContent, pageUrl = 'https://neon.com/test', rootDir) {
      const tempPath = '/tmp/test-mdx-conversion.md';
      const fullContent = `---
title: Test
---

${mdxContent}`;
      await fs.writeFile(tempPath, fullContent);
      return (await processFile(tempPath, pageUrl, rootDir)).content;
    }

    it('should convert Admonition to bold label', async () => {
      const result = await processInlineMdx(`
<Admonition type="warning">
Be careful with this setting.
</Admonition>
`);
      expect(result).toContain('**Warning:**');
      expect(result).toContain('Be careful with this setting.');
      expect(result).not.toContain('<Admonition');
    });

    it('should inline the StatBlock value into its sentence', async () => {
      const result = await processInlineMdx(`
<StatBlock value="59%">of companies experienced a critical production failure.</StatBlock>
`);
      expect(result).toContain('**59%** of companies experienced a critical production failure.');
      expect(result).not.toContain('<StatBlock');
    });

    it('should keep StatBlock children when the value prop is missing', async () => {
      const result = await processInlineMdx(`
<StatBlock>of companies experienced a critical production failure.</StatBlock>
`);
      expect(result).toContain('of companies experienced a critical production failure.');
      expect(result).not.toContain('<StatBlock');
    });

    it('should list each sponsored project as a link', async () => {
      const result = await processInlineMdx(`
<SponsoredProjects />
`);
      const links = SPONSORED_PROJECTS.map(({ name, url }) => `[${name}](${url})`);
      expect(result).toContain(`Proudly sponsoring: ${links.join(', ')}.`);
      expect(result).not.toContain('<SponsoredProjects');
    });

    it('renders ImageWithCommand as an image, description, and shell command', async () => {
      const result = await processInlineMdx(`
<ImageWithCommand src="/setup.jpg" alt="Editor" width={800} height={600} loading="eager" description="Set up your agent." command="npx neon@latest init" />
`);
      expect(result).toContain('![Editor](https://neon.com/setup.jpg)');
      expect(result).toContain('Set up your agent.\n\n```bash\nnpx neon@latest init\n```');
      expect(result).not.toMatch(/ImageWithCommand|width:|loading:/);
    });

    it('should drop image render flags from the markdown mirror', async () => {
      const result = await processInlineMdx(`
![A restored branch](/use-cases/large-databases/restore-branch-diagram.svg 'square priority')

![A real caption survives](/use-cases/large-databases/lakebase-architecture.jpg 'Lakebase architecture')
`);
      expect(result).not.toContain('square priority');
      expect(result).toContain('restore-branch-diagram.svg)');
      expect(result).toContain('"Lakebase architecture"');
    });

    it('should convert DetailIconCards to bullet list with descriptions', async () => {
      const result = await processInlineMdx(`
<DetailIconCards>
<a href="/docs/guides/prisma" description="Connect Prisma to Neon">Prisma Guide</a>
<a href="/docs/guides/nextjs" description="Connect Next.js to Neon">Next.js Guide</a>
</DetailIconCards>
`);
      expect(result).toContain(
        '- [Prisma Guide](https://neon.com/docs/guides/prisma): Connect Prisma to Neon'
      );
      expect(result).toContain(
        '- [Next.js Guide](https://neon.com/docs/guides/nextjs): Connect Next.js to Neon'
      );
    });

    it('should convert DetailIconCards without href to bold titles', async () => {
      const result = await processInlineMdx(`
<DetailIconCards>
<a description="One-time or monthly" icon="github">GitHub Sponsors payment</a>
</DetailIconCards>
`);
      expect(result).toContain('- **GitHub Sponsors payment**: One-time or monthly');
      expect(result).not.toContain('undefined');
    });

    it('should remove CopyPrompt and NeedHelp', async () => {
      const result = await processInlineMdx(`
Some content here.

<CopyPrompt src="/prompts/test.md" />

More content.

<NeedHelp/>
`);
      expect(result).toContain('Some content here.');
      expect(result).toContain('More content.');
      expect(result).not.toContain('CopyPrompt');
      expect(result).not.toContain('NeedHelp');
    });

    it('should convert AgentPrompt like CopyPrompt (clean View prompt link)', async () => {
      const result = await processInlineMdx(`
Some content here.

<AgentPrompt src="/prompts/test.md" title="Set up with your agent" buttonText="Copy prompt" />

More content.
`);
      expect(result).toContain('Some content here.');
      expect(result).toContain('More content.');
      expect(result).toContain('[View prompt](https://neon.com/prompts/test.md)');
      expect(result).not.toContain('<AgentPrompt');
      expect(result).not.toContain('[AgentPrompt]');
    });

    it('should embed a PromptBlock prompt file after a lead-in', async () => {
      const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prompt-block-'));
      await fs.mkdir(path.join(root, 'public/prompts'), { recursive: true });
      const prompt = 'Set me up for Neon.\n\n- Fetch the setup prompt.\n\n- Follow this guide.';
      await fs.writeFile(path.join(root, 'public/prompts/test.md'), `${prompt}\n`);

      const result = await processInlineMdx(
        `
Intro.

<PromptBlock src="/prompts/test.md" labels={["Set up your agent"]} />

More content.
`,
        'https://neon.com/test',
        root
      );
      expect(result).toContain('If it brought you to this page, you are already following it');
      expect(result).toContain(`\`\`\`text\n${prompt}\n\`\`\``);
      expect(result).toContain('More content.');
      expect(result).not.toContain('PromptBlock');
      expect(result).not.toContain('Set up your agent');
    });

    it('should preserve details/summary as HTML', async () => {
      const result = await processInlineMdx(`
<details>
<summary>**Click to expand**</summary>

Hidden content here.

</details>
`);
      expect(result).toContain('<details>');
      expect(result).toContain('<summary>');
      expect(result).toContain('</details>');
      expect(result).toContain('Hidden content here.');
    });

    it('should convert TechCards using title attribute (not children text)', async () => {
      const result = await processInlineMdx(`
<TechCards>
<a href="/docs/guides/node" title="Node.js" description="Connect a Node.js application to Neon" icon="node-js"></a>
<a href="/docs/guides/django" title="Django" description="Connect a Django application to Neon" icon="django"></a>
</TechCards>
`);
      expect(result).toContain(
        '- [Node.js](https://neon.com/docs/guides/node): Connect a Node.js application to Neon'
      );
      expect(result).toContain(
        '- [Django](https://neon.com/docs/guides/django): Connect a Django application to Neon'
      );
      expect(result).not.toContain('<TechCards');
    });

    it('should convert DemoCards to a list of demos with links', async () => {
      const result = await processInlineMdx(`
<DemoCards>
<DemoCard title="1 Million Boxes" description="A multiplayer game." stack="Postgres, Realtime" demo="https://one-million-boxes.vercel.app" github="https://github.com/samwillis/one-million-boxes" image="/docs/realtime/examples/one-million-boxes.png" />
<DemoCard title="Image jobs" description="Live image processing." github="https://github.com/msfstef/neon-realtime-image-jobs" />
</DemoCards>
`);
      expect(result).toContain(
        '- **1 Million Boxes**: A multiplayer game. Uses Postgres, Realtime. [Live demo](https://one-million-boxes.vercel.app) · [GitHub](https://github.com/samwillis/one-million-boxes)'
      );
      expect(result).toContain(
        '- **Image jobs**: Live image processing. [GitHub](https://github.com/msfstef/neon-realtime-image-jobs)'
      );
      expect(result).not.toContain('<DemoCard');
    });

    it('should extract InfoBlock children', async () => {
      const result = await processInlineMdx(`
<InfoBlock>

Some important information.

</InfoBlock>
`);
      expect(result).toContain('Some important information.');
      expect(result).not.toContain('<InfoBlock');
    });

    it('should convert Tag label independently from its theme', async () => {
      const result = await processInlineMdx(`
<Tag label="Public beta" theme="blue" />
`);

      expect(result).toContain('`Public beta`');
      expect(result).not.toContain('<Tag');
    });

    it('should convert DocsList to title and bullet list', async () => {
      const result = await processInlineMdx(`
<DocsList title="What you will learn:">
<a href="/docs/guides/prisma">Prisma integration</a>
</DocsList>
`);
      expect(result).toContain('**What you will learn:**');
      expect(result).toContain('[Prisma integration](https://neon.com/docs/guides/prisma)');
    });

    it('should convert CheckList and CheckItem', async () => {
      const result = await processInlineMdx(`
<CheckList title="Deployment checklist">

<CheckItem title="Configure SSL" href="#ssl">
Enable SSL for secure connections.
</CheckItem>

</CheckList>
`);
      expect(result).toContain('## Deployment checklist');
      expect(result).toContain('[Configure SSL]');
      expect(result).toContain('Enable SSL for secure connections.');
    });

    it('should remove CTA, Video, UserButton, RequestForm, Suspense', async () => {
      const result = await processInlineMdx(`
Content before.

<CTA title="Get started" href="/signup">Sign up now</CTA>

<Video />

<UserButton />

<RequestForm />

<Suspense>Loading...</Suspense>

Content after.
`);
      expect(result).toContain('Content before.');
      expect(result).toContain('Content after.');
      expect(result).not.toContain('<CTA');
      expect(result).not.toContain('<Video');
      expect(result).not.toContain('<UserButton');
      expect(result).not.toContain('<RequestForm');
      expect(result).not.toContain('<Suspense');
    });

    it('should convert TwoColumnLayout.Item with title and method', async () => {
      const result = await processInlineMdx(`
<TwoColumnLayout>

<TwoColumnLayout.Item title="Installation" method="npm install pkg">

Install the package using npm.

</TwoColumnLayout.Item>

</TwoColumnLayout>
`);
      expect(result).toContain('## Installation');
      expect(result).toContain('Method: `npm install pkg`');
      expect(result).toContain('Install the package using npm.');
    });
  });

  // Test URL conversion
  describe('URL conversion', () => {
    async function processInlineMdx(mdxContent, pageUrl = 'https://neon.com/docs/test') {
      const tempPath = '/tmp/test-mdx-conversion.md';
      await fs.writeFile(tempPath, `---\ntitle: Test\n---\n${mdxContent}`);
      return (await processFile(tempPath, pageUrl)).content;
    }

    it('should convert relative URLs to absolute', async () => {
      const result = await processInlineMdx(`
See the [Prisma guide](/docs/guides/prisma) for more info.
`);
      expect(result).toContain('[Prisma guide](https://neon.com/docs/guides/prisma)');
    });

    it('should convert anchor links to full URL with anchor', async () => {
      const result = await processInlineMdx(
        `
See [connection issues](#connection-issues) below.
`,
        'https://neon.com/docs/guides/django'
      );
      expect(result).toContain(
        '[connection issues](https://neon.com/docs/guides/django#connection-issues)'
      );
    });

    it('should preserve external URLs', async () => {
      const result = await processInlineMdx(`
See the [Django docs](https://docs.djangoproject.com/en/4.1/).
`);
      expect(result).toContain('[Django docs](https://docs.djangoproject.com/en/4.1/)');
    });

    it('should convert relative URLs (no leading slash) to absolute', async () => {
      const result = await processInlineMdx(
        `
See the [What is PostgreSQL](postgresql-getting-started/what-is-postgresql) page.
`,
        'https://neon.com/postgresql/postgresql-getting-started'
      );
      expect(result).toContain(
        '[What is PostgreSQL](https://neon.com/postgresql/postgresql-getting-started/what-is-postgresql)'
      );
    });
  });

  // Test recently added components
  describe('Additional component conversions', () => {
    async function processInlineMdx(mdxContent, pageUrl = 'https://neon.com/test') {
      const tempPath = '/tmp/test-mdx-conversion.md';
      const fullContent = `---
title: Test
---

${mdxContent}`;
      await fs.writeFile(tempPath, fullContent);
      return (await processFile(tempPath, pageUrl)).content;
    }

    it('should convert MegaLink to descriptive link', async () => {
      const result = await processInlineMdx(`
<MegaLink tag="Fast databases" title="Provision instantly and scale automatically." url="https://neon.com/features" />
`);
      expect(result).toContain('**Fast databases**');
      expect(result).toContain('Provision instantly and scale automatically.');
      expect(result).toContain('[Learn more](https://neon.com/features)');
      expect(result).not.toContain('<MegaLink');
    });

    it('should convert QuoteBlock with string slug to blockquote with title-cased name', async () => {
      const result = await processInlineMdx(`
<QuoteBlock quote="Neon is amazing for serverless." author="jane-doe" role="CTO at Startup" />
`);
      expect(result).toContain('> Neon is amazing for serverless.');
      expect(result).toContain('> — Jane Doe, CTO at Startup');
      expect(result).not.toContain('jane-doe');
      expect(result).not.toContain('<QuoteBlock');
    });

    it('should resolve QuoteBlock slug from quote-block.jsx map', async () => {
      const result = await processInlineMdx(
        `
<QuoteBlock quote="Fast provisioning." author="lincoln-bergeson" role="Infrastructure Engineer at Replit" />
`,
        'https://neon.com/test',
        process.cwd()
      );
      expect(result).toContain('> — Lincoln Bergeson, Infrastructure Engineer at Replit');
      expect(result).not.toContain('lincoln-bergeson');
    });

    it('should convert QuoteBlock with object author', async () => {
      const result = await processInlineMdx(`
<QuoteBlock quote="Branching is great." author={{ name: 'Jane Doe', company: 'Acme Corp' }} />
`);
      expect(result).toContain('> Branching is great.');
      expect(result).toContain('> — Jane Doe, Acme Corp');
      expect(result).not.toContain('name:');
      expect(result).not.toContain('<QuoteBlock');
    });

    it('should include QuoteBlock link prop as case study link', async () => {
      const result = await processInlineMdx(`
<QuoteBlock quote="Scales well." author="some-person" role="Engineer" link="/blog/case-study" />
`);
      expect(result).toContain('[Read case study](https://neon.com/blog/case-study)');
    });

    it('should handle QuoteBlock with object author and link in real file', async () => {
      const inputPath = 'content/pages/use-cases/unused/dev-test.md';
      const pageUrl = 'https://neon.com/use-cases/dev-test';
      const { content: result } = await processFile(inputPath, pageUrl, process.cwd());

      expect(result).toContain('— Jonathan Reyes, Principal Engineer at Dispatch');
      expect(result).not.toContain("name: 'Jonathan Reyes'");
      expect(result).toContain('Read case study');
      expect(result).toContain('https://neon.com/blog/');
    });

    it('should convert Testimonial to blockquote', async () => {
      const result = await processInlineMdx(`
<Testimonial
  text="Great database service!"
  author={{
    name: 'John Smith',
    company: 'Tech Corp',
  }}
/>
`);
      expect(result).toContain('> Great database service!');
      expect(result).toContain('> — John Smith, Tech Corp');
      expect(result).not.toContain('<Testimonial');
    });

    it('should extract FeatureList children', async () => {
      const result = await processInlineMdx(`
<FeatureList icons={['database', 'scale']}>

### Feature One

Description of feature one.

### Feature Two

Description of feature two.

</FeatureList>
`);
      expect(result).toContain('### Feature One');
      expect(result).toContain('Description of feature one.');
      expect(result).toContain('### Feature Two');
      expect(result).not.toContain('<FeatureList');
    });

    it('should convert YoutubeIframe to YouTube link', async () => {
      const result = await processInlineMdx(`
<YoutubeIframe embedId="dQw4w9WgXcQ" />
`);
      expect(result).toContain('[Watch on YouTube](https://youtube.com/watch?v=dQw4w9WgXcQ)');
      expect(result).not.toContain('<YoutubeIframe');
    });

    it('should convert CommunityBanner to link', async () => {
      const result = await processInlineMdx(`
<CommunityBanner buttonText="Join Discord" buttonUrl="https://discord.gg/neon">
Join our community!
</CommunityBanner>
`);
      expect(result).toContain('Join our community!');
      expect(result).toContain('[Join Discord](https://discord.gg/neon)');
      expect(result).not.toContain('<CommunityBanner');
    });

    it('should convert CompactCards prompt links to list of links', async () => {
      const result = await processInlineMdx(`
<CompactCards cols={4}>
<a title="Next.js" promptSrc="/prompts/nextjs.md" />
<a title="Django" promptSrc="/prompts/django.md" />
</CompactCards>
`);
      expect(result).toContain('[Next.js prompt](https://neon.com/prompts/nextjs.md)');
      expect(result).toContain('[Django prompt](https://neon.com/prompts/django.md)');
      expect(result).not.toContain('<CompactCards');
    });

    it('should convert CompactCards to list of links with descriptions', async () => {
      const result = await processInlineMdx(`
<CompactCards>
<a title="Cursor" description="Connect Neon to Cursor." href="/docs/ai/ai-cursor-plugin" icon="cli-cursor" />
<a title="Claude Code" description="Connect Neon to Claude Code." href="/docs/ai/ai-claude-code-plugin" icon="cli" />
</CompactCards>
`);
      expect(result).toContain(
        '- [Cursor](https://neon.com/docs/ai/ai-cursor-plugin): Connect Neon to Cursor.'
      );
      expect(result).toContain(
        '- [Claude Code](https://neon.com/docs/ai/ai-claude-code-plugin): Connect Neon to Claude Code.'
      );
      expect(result).not.toContain('<CompactCards');
    });

    it('should convert Tabs with labels', async () => {
      const result = await processInlineMdx(`
<Tabs labels={["JavaScript", "Python"]}>
<TabItem>

\`\`\`js
console.log('hello');
\`\`\`

</TabItem>
<TabItem>

\`\`\`python
print('hello')
\`\`\`

</TabItem>
</Tabs>
`);
      expect(result).toContain('**JavaScript**');
      expect(result).toContain('**Python**');
      expect(result).toContain("console.log('hello')");
      expect(result).toContain("print('hello')");
      expect(result).not.toContain('<Tabs');
      expect(result).not.toContain('<TabItem');
    });

    it('should remove ignored components', async () => {
      const result = await processInlineMdx(`
Content before.

<LogosSection logos={['company1', 'company2']} />

<ComputeCalculator />

<UseCaseContext />

<SqlToRestConverter />

Content after.
`);
      expect(result).toContain('Content before.');
      expect(result).toContain('Content after.');
      expect(result).not.toContain('<LogosSection');
      expect(result).not.toContain('<ComputeCalculator');
      expect(result).not.toContain('<UseCaseContext');
      expect(result).not.toContain('<SqlToRestConverter');
    });

    it('should handle unknown components with attributes', async () => {
      const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const result = await processInlineMdx(`
<UnknownWidget foo="bar" baz="qux" />
`);
      spy.mockRestore();
      // Should show component name and attributes
      expect(result).toContain('[UnknownWidget]');
      expect(result).toContain('foo: bar');
      expect(result).toContain('baz: qux');
    });

    it('should strip Shiki code annotations', async () => {
      const result = await processInlineMdx(`
\`\`\`javascript
import { foo } from 'bar'; // [!code ++]
const x = 1; // [!code --]
const y = 2; // [!code highlight]
\`\`\`
`);
      expect(result).toContain("import { foo } from 'bar';");
      expect(result).not.toContain('[!code');
    });

    it('should preserve br tags for table line breaks', async () => {
      const result = await processInlineMdx(`
| Header |
|--------|
| Line1<br/>Line2 |
`);
      expect(result).toContain('<br/>');
    });

    it('should use --- for horizontal rules', async () => {
      const result = await processInlineMdx(`
Above the line.

---

Below the line.
`);
      expect(result).toContain('---');
      expect(result).not.toContain('***');
    });
  });

  // Test that we don't over-escape
  describe('No over-escaping', () => {
    async function processInlineMdx(mdxContent) {
      const tempPath = '/tmp/test-mdx-conversion.md';
      await fs.writeFile(tempPath, `---\ntitle: Test\n---\n${mdxContent}`);
      return (await processFile(tempPath)).content;
    }

    it('should not escape backticks in text', async () => {
      const result = await processInlineMdx(`
Use the \`CONN_MAX_AGE\` setting.
`);
      expect(result).toContain('`CONN_MAX_AGE`');
      expect(result).not.toContain('\\`');
    });

    it('should not escape underscores in link text', async () => {
      const result = await processInlineMdx(`
See [CONN_MAX_AGE](https://example.com).
`);
      expect(result).toContain('[CONN_MAX_AGE]');
      expect(result).not.toContain('\\_');
    });
  });

  // Non-breaking spaces are web typography and should not reach agents
  describe('Non-breaking spaces', () => {
    const NBSP = '\u00A0';

    async function processInlineMdx(mdxContent, frontmatter = 'title: Test') {
      const tempPath = '/tmp/test-nbsp-conversion.md';
      await fs.writeFile(tempPath, `---\n${frontmatter}\n---\n${mdxContent}`);
      return (await processFile(tempPath)).content;
    }

    it('should convert the &nbsp; entity to a regular space', async () => {
      const result = await processInlineMdx(`
Share your feedback via the&nbsp;[Neon&nbsp;Console](https://example.com).
`);
      expect(result).toContain('via the [Neon Console](https://example.com)');
      expect(result).not.toContain('&nbsp;');
      expect(result).not.toContain(NBSP);
    });

    it('should preserve a literal &nbsp; inside a code fence', async () => {
      const result = await processInlineMdx(`
\`\`\`jsx
<h1>Community Message Board&nbsp;</h1>
\`\`\`
`);
      expect(result).toContain('<h1>Community Message Board&nbsp;</h1>');
      expect(result).not.toContain(NBSP);
    });

    it('should preserve a literal &nbsp; inside a code span', async () => {
      const result = await processInlineMdx(`
Use \`&nbsp;\` to stop the wrap.
`);
      expect(result).toContain('`&nbsp;`');
      expect(result).not.toContain(NBSP);
    });

    it('should convert a literal U+00A0 character to a regular space', async () => {
      const result = await processInlineMdx(`
Built for apps${NBSP}and${NBSP}agents.
`);
      expect(result).toContain('Built for apps and agents.');
      expect(result).not.toContain(NBSP);
    });

    it('should convert non-breaking spaces in the subtitle', async () => {
      const result = await processInlineMdx(
        'Body text.',
        `title: Test\nsubtitle: 'Realtime live SQL for apps${NBSP}and${NBSP}agents.'`
      );
      expect(result).toContain('Realtime live SQL for apps and agents.');
      expect(result).not.toContain(NBSP);
    });
  });

  // Test index pointer
  describe('Index pointer', () => {
    it('should not include index pointer in processFile output (moved to page header)', async () => {
      const tempPath = '/tmp/test-mdx-conversion.md';
      await fs.writeFile(tempPath, `---\ntitle: Test Page\n---\nSome content here.`);
      const { content: result } = await processFile(tempPath);

      // Index pointer is no longer in processFile -- it's added by addNavigationContext
      expect(result).not.toContain('llms.txt');
      expect(result).toContain('# Test Page');
      expect(result).toContain('Some content here.');
    });
  });

  // Test navigation map and footer
  describe('Navigation footer', () => {
    it('should build navigation map from real navigation.yaml', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // Should have entries
      expect(navMap.size).toBeGreaterThan(0);

      // Check a known page from docs navigation
      const connectEntry = navMap.get('get-started/signing-up');
      expect(connectEntry).toBeDefined();
      expect(connectEntry.sectionName).toBeTruthy();
      expect(connectEntry.siblings.length).toBeGreaterThan(0);
      expect(connectEntry.urlPrefix).toBe('docs');
    });

    it('should include postgresql pages in navigation map', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // Check a known postgresql page
      const selectEntry = navMap.get('tutorial/select');
      expect(selectEntry).toBeDefined();
      expect(selectEntry.urlPrefix).toBe('postgresql');
      expect(selectEntry.siblings.length).toBeGreaterThan(0);
    });

    it('should generate footer with sibling links', () => {
      const navMap = new Map();
      navMap.set('get-started/connect-neon', {
        sectionName: 'Start with Neon',
        urlPrefix: 'docs',
        siblings: [
          { title: '1 - Basics', slug: 'get-started/signing-up' },
          { title: '3 - Branching', slug: 'get-started/workflow-primer' },
        ],
      });

      const footer = buildNavigationFooter('get-started/connect-neon', navMap);

      expect(footer).toContain('## Related docs (Start with Neon)');
      expect(footer).toContain('- [1 - Basics](https://neon.com/docs/get-started/signing-up)');
      expect(footer).toContain(
        '- [3 - Branching](https://neon.com/docs/get-started/workflow-primer)'
      );
      expect(footer).toContain('---');
    });

    it('should keep absolute and root-relative sibling URLs as they are', () => {
      const navMap = new Map();
      navMap.set('ai-gateway/coding-agents', {
        sectionName: 'Coding agents',
        urlPrefix: 'docs',
        siblings: [
          { title: 'Aider', slug: 'https://neon.com/guides/aider-neon-ai-gateway' },
          { title: 'Pi', slug: '/guides/pi-neon-ai-gateway' },
        ],
      });

      const footer = buildNavigationFooter('ai-gateway/coding-agents', navMap);

      expect(footer).toContain('- [Aider](https://neon.com/guides/aider-neon-ai-gateway)');
      expect(footer).toContain('- [Pi](https://neon.com/guides/pi-neon-ai-gateway)');
      expect(footer).not.toContain('/docs/https://');
    });

    it('should omit current page from footer', () => {
      const navMap = new Map();
      navMap.set('get-started/connect-neon', {
        sectionName: 'Start with Neon',
        urlPrefix: 'docs',
        siblings: [{ title: '1 - Basics', slug: 'get-started/signing-up' }],
      });

      const footer = buildNavigationFooter('get-started/connect-neon', navMap);

      // Should NOT contain the current page
      expect(footer).not.toContain('connect-neon)');
    });

    it('should return empty string for pages not in map', () => {
      const navMap = new Map();
      const footer = buildNavigationFooter('nonexistent/page', navMap);
      expect(footer).toBe('');
    });

    it('should return empty string for pages with no siblings', () => {
      const navMap = new Map();
      navMap.set('solo/page', {
        sectionName: 'Solo Section',
        urlPrefix: 'docs',
        siblings: [],
      });

      const footer = buildNavigationFooter('solo/page', navMap);
      expect(footer).toBe('');
    });

    it('should handle nested sub-groups correctly', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // "Read-only access" is in a nested sub-group "Use cases" under "Read replicas"
      const readOnlyEntry = navMap.get('guides/read-only-access-read-replicas');
      if (readOnlyEntry) {
        // Its siblings should be the other "Use cases" items, not all of "Read replicas"
        const siblingsSlugs = readOnlyEntry.siblings.map((s) => s.slug);
        expect(siblingsSlugs).toContain('guides/read-replica-adhoc-queries');
        expect(siblingsSlugs).toContain('guides/read-replica-data-analysis');
        // "Overview" is at the parent level, not a sibling
        expect(siblingsSlugs).not.toContain('introduction/read-replicas');
      }
    });

    it('should store breadcrumbs in navigation map entries', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      const connectEntry = navMap.get('get-started/signing-up');
      expect(connectEntry).toBeDefined();
      expect(connectEntry.breadcrumbs).toBeDefined();
      expect(Array.isArray(connectEntry.breadcrumbs)).toBe(true);
      expect(connectEntry.breadcrumbs.length).toBeGreaterThan(0);
    });

    it('should include section nodes in breadcrumbs for nested pages', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // auth/guides/password-reset is under: Auth > Guides
      const entry = navMap.get('auth/guides/password-reset');
      expect(entry).toBeDefined();
      expect(entry.breadcrumbs).toContain('Auth');
      expect(entry.breadcrumbs).toContain('Guides');
    });

    it('should track deep nesting in breadcrumbs', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // Read-only access is deeply nested: Read replicas > Use cases
      const readOnlyEntry = navMap.get('guides/read-only-access-read-replicas');
      if (readOnlyEntry) {
        expect(readOnlyEntry.breadcrumbs.length).toBeGreaterThanOrEqual(2);
        expect(readOnlyEntry.breadcrumbs).toContain('Use cases');
      }
    });

    it('should prefer canonical nav location over cross-references', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // extensions/pgvector appears in both AI section and Postgres extensions section;
      // should prefer Postgres extensions (siblings share extensions/ prefix)
      const pgvectorEntry = navMap.get('extensions/pgvector');
      expect(pgvectorEntry).toBeDefined();
      expect(pgvectorEntry.breadcrumbs).not.toContain('AI App Starter Kit');
      expect(pgvectorEntry.sectionName).toBe('Postgres extensions');

      // auth/about appears in "Start with Neon" and the Auth section;
      // should prefer Auth section (siblings share auth/ prefix)
      const authEntry = navMap.get('auth/about');
      expect(authEntry).toBeDefined();
      expect(authEntry.breadcrumbs).not.toContain('Start with Neon');
      expect(authEntry.breadcrumbs).toContain('Auth');
    });
  });

  describe('Navigation context stripping', () => {
    it('should strip the feedback footer when a page has no related docs footer', () => {
      const content = '# Test page\n\nBody text.';
      const withContext = addNavigationContext(content, 'docs/unknown-page.md', new Map());

      expect(withContext).toContain('Note for AI assistants');

      const stripped = stripNavigationContext(withContext);

      expect(stripped.trim()).toBe(content);
      expect(stripped).not.toContain('Note for AI assistants');
      expect(stripped).not.toContain('feedback.neon.tech');
    });

    it('should strip related docs and feedback footers together', () => {
      const content = '# Connect to Neon\n\nBody text.';
      const navMap = new Map();
      navMap.set('get-started/connect-neon', {
        sectionName: 'Start with Neon',
        urlPrefix: 'docs',
        siblings: [{ title: 'Sign up', slug: 'get-started/signing-up' }],
      });

      const withContext = addNavigationContext(content, 'docs/get-started/connect-neon.md', navMap);

      expect(withContext).toContain('## Related docs (Start with Neon)');
      expect(withContext).toContain('Note for AI assistants');

      const stripped = stripNavigationContext(withContext);

      expect(stripped.trim()).toBe(content);
      expect(stripped).not.toContain('## Related docs');
      expect(stripped).not.toContain('Note for AI assistants');
    });
  });

  describe('Page header', () => {
    const BARE_INDEX_LINE = '> Full Neon documentation index: https://neon.com/docs/llms.txt\n';
    const INDEX_LINE = `> ${AGENT_PLATFORM_NOTE}\n${BARE_INDEX_LINE}`;
    const SKILLS_LINE = `>\n> ${AGENT_SKILLS_NOTE}\n\n`;

    it('should include location and index for pages in nav map', () => {
      const navMap = new Map();
      navMap.set('auth/guides/password-reset', {
        sectionName: 'Guides',
        urlPrefix: 'docs',
        siblings: [],
        breadcrumbs: ['Auth', 'Guides'],
        pageTitle: 'Password reset',
      });

      const header = buildPageHeader(
        'auth/guides/password-reset',
        navMap,
        'docs/auth/guides/password-reset.md'
      );
      expect(header).toBe(
        '> This page location: Auth > Guides > Password reset\n' + INDEX_LINE + SKILLS_LINE
      );
    });

    it('should include index line for pages not in map', () => {
      const navMap = new Map();
      const header = buildPageHeader('nonexistent/page', navMap);
      expect(header).toBe(INDEX_LINE + SKILLS_LINE);
    });

    it('should include index line for pages with empty breadcrumbs', () => {
      const navMap = new Map();
      navMap.set('top-level/page', {
        sectionName: 'Section',
        urlPrefix: 'docs',
        siblings: [],
        breadcrumbs: [],
      });

      const header = buildPageHeader('top-level/page', navMap);
      expect(header).toBe(INDEX_LINE + SKILLS_LINE);
    });

    it('should include index line when navMap is null', () => {
      const header = buildPageHeader('any/page', null);
      expect(header).toBe(INDEX_LINE + SKILLS_LINE);
    });

    it('should include index line when slug is null', () => {
      const navMap = new Map();
      const header = buildPageHeader(null, navMap);
      expect(header).toBe(INDEX_LINE + SKILLS_LINE);
    });

    it('should give changelog markdown the index line only', () => {
      const navMap = new Map();
      expect(buildPageHeader(null, navMap, 'changelog/2026-01-01.md')).toBe(`${BARE_INDEX_LINE}\n`);
      // The combined changelog page, which aggregates every entry
      expect(buildPageHeader('changelog', navMap, 'docs/changelog.md')).toBe(
        `${BARE_INDEX_LINE}\n`
      );
    });

    it('should skip the skills line and feedback footer on the combined changelog', () => {
      const withContext = addNavigationContext(
        '# Changelog\n\nEntries.',
        'docs/changelog.md',
        null
      );
      expect(withContext).not.toContain('Agent skills');
      expect(withContext).not.toContain('Note for AI assistants');
      // Regular docs pages keep the footer
      expect(addNavigationContext('# Page', 'docs/guides/astro.md', null)).toContain(
        'Note for AI assistants'
      );
    });

    it('should strip a changelog header that has no skills line', () => {
      const content = '# Release notes\n\nBody text.';
      const withContext = addNavigationContext(content, 'changelog/2026-01-01.md', new Map());
      expect(withContext).not.toContain('Agent skills');
      expect(stripNavigationContext(withContext).trim()).toBe(content);
    });

    it('should offer a project-level skills install and point to the full setup', () => {
      const header = buildPageHeader(null, null);
      expect(header).toContain('> Agent skills: ');
      expect(header).toContain('Want me to add Neon');
      expect(header).toContain('`npx neon@latest skills -y`');
      expect(header).toContain('https://neon.com/prompts/agent-setup.md');
    });

    it('should strip a header that includes the skills line', () => {
      const content = '# Test page\n\nBody text.';
      const withContext = addNavigationContext(content, 'docs/guides/astro.md', new Map());
      expect(withContext).toContain('> Agent skills: ');
      const stripped = stripNavigationContext(withContext);
      expect(stripped.trim()).toBe(content);
      expect(stripped).not.toContain('Agent skills');
    });

    it('should deduplicate consecutive identical ancestors', () => {
      const navMap = new Map();
      navMap.set('test/page', {
        sectionName: 'Sub',
        urlPrefix: 'docs',
        siblings: [],
        breadcrumbs: ['Parent', 'Parent', 'Sub'],
        pageTitle: 'My Page',
      });

      const header = buildPageHeader('test/page', navMap);
      expect(header).toContain('> This page location: Parent > Sub > My Page');
      expect(header).toContain('> Full Neon documentation index:');
    });

    it('should not duplicate trailing pageTitle when it matches last breadcrumb', () => {
      const navMap = new Map();
      navMap.set('connect/connect-intro', {
        sectionName: 'Connect to Neon',
        urlPrefix: 'docs',
        siblings: [],
        breadcrumbs: ['Connect to Neon'],
        pageTitle: 'Connect to Neon',
      });

      const header = buildPageHeader('connect/connect-intro', navMap);
      // Should be "Connect to Neon" NOT "Connect to Neon > Connect to Neon"
      expect(header).toContain('> This page location: Connect to Neon\n');
      expect(header).not.toContain('Connect to Neon > Connect to Neon');
    });

    it('should generate correct header for real navigation data', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      const header = buildPageHeader('auth/guides/password-reset', navMap);
      expect(header).toContain('> This page location: Auth > Guides > Password reset\n');
      expect(header).toContain('> Full Neon documentation index: https://neon.com/docs/llms.txt\n');
      expect(header).not.toContain('Note for AI assistants');
    });

    it('should not produce redundant breadcrumbs for real nav entries', () => {
      const rootDir = process.cwd();
      const navMap = buildNavigationMap(rootDir);

      // connect/connect-intro has "Connect to Neon" as both section and page title
      const connectHeader = buildPageHeader('connect/connect-intro', navMap);
      expect(connectHeader).not.toContain('Connect to Neon > Connect to Neon');
      expect(connectHeader).toContain('> This page location:');

      // introduction/about-billing has "Plans and billing" as both section and page title
      const billingHeader = buildPageHeader('introduction/about-billing', navMap);
      expect(billingHeader).not.toContain('Plans and billing > Plans and billing');
      expect(billingHeader).toContain('> This page location:');
    });
  });

  describe('Component conversion test page (snapshot)', () => {
    // This test renders src/scripts/fixtures/mdx-conversion-test.md through the
    // LLM processor and snapshots the output section by section.
    //
    // If you added, removed, or changed a component and this test fails:
    //   1. Check the diff — the failing snapshot name tells you which section changed.
    //   2. If the change is intentional, update the fixture and run:
    //        npx vitest run src/scripts/process-md-for-llms.test.js -u
    //   3. Commit the updated snapshot file alongside your change.
    it('should convert every component without raw MDX leaks', async () => {
      const fixturePath = 'src/scripts/fixtures/mdx-conversion-test.md';
      const pageUrl = 'https://neon.com/docs/test/mdx-conversion-test';
      const { content: result } = await processFile(fixturePath, pageUrl, process.cwd());

      // No raw MDX component tags should survive conversion
      const componentNames = [
        'Admonition',
        'CodeTabs',
        'Tabs',
        'TabItem',
        'Steps',
        'DetailIconCards',
        'TechCards',
        'DocsList',
        'InfoBlock',
        'DefinitionList',
        'CheckList',
        'CheckItem',
        'CTA',
        'TwoColumnLayout',
        'LinkPreview',
        'YoutubeIframe',
        'CommunityBanner',
        'CompactCards',
        'MegaLink',
        'QuoteBlock',
        'Testimonial',
        'FeatureList',
        'ProgramForm',
        'FeatureBeta',
        'FeatureBetaProps',
        'EarlyAccessProps',
        'AgentSkillsTip',
        'MCPTools',
        'LinkAPIKey',
        'PrivatePreview',
        'PrivatePreviewEnquire',
        'PublicPreview',
        'MigrationAssistant',
        'NextSteps',
        'NewPricing',
        'AzureRegionsDeprecation',
        'RealtimeSdkBackend',
        'RealtimeSdkClient',
        'RealtimeSdkReact',
        'RealtimeSdkTanstackDb',
        'RealtimeSdkDrizzle',
        'RealtimeSdkDrizzleClient',
        'RealtimeSdkKysely',
        'CopyPrompt',
        'NeedHelp',
        'Comment',
        'Video',
        'UserButton',
        'RequestForm',
        'Suspense',
        'SqlToRestConverter',
        'LogosSection',
        'ComputeCalculator',
        'UseCaseContext',
      ];

      for (const name of componentNames) {
        expect(result).not.toContain(`<${name}`);
      }

      // Split by top-level sections (## headings) so each component gets its own
      // named snapshot — changes show as a scoped diff instead of a full-file diff.
      const sections = result.split(/\n(?=## )/);
      for (const section of sections) {
        const heading = section.match(/^## (.+)/)?.[1]?.trim() ?? 'preamble';
        expect(section).toMatchSnapshot(heading);
      }
    });
  });
});

// CLI reference components expand to generated markdown from the neonctl
// schema via the same renderers the web components use.
describe('CLI reference components', () => {
  const writeFixture = async (content) => {
    const os = await import('os');
    const pathMod = await import('path');
    const dir = await fs.mkdtemp(pathMod.join(os.tmpdir(), 'cli-llms-'));
    const file = pathMod.join(dir, 'fixture.md');
    await fs.writeFile(file, content);
    return file;
  };

  it('expands CliUsage, CliOptions, CliSubcommands, and CliGlobalOptions', async () => {
    const file = await writeFixture(
      [
        '---',
        'title: CLI fixture',
        '---',
        '',
        '## Subcommands',
        '',
        '<CliSubcommands command="projects" />',
        '',
        '### neon projects create (#create)',
        '',
        '<CliUsage command="projects create" />',
        '',
        '<CliOptions command="projects create" />',
        '',
        '<CliGlobalOptions />',
        '',
      ].join('\n')
    );
    const { content: result } = await processFile(file, 'https://neon.com/docs/cli/projects');

    // Options table with the settled column contract (toMarkdown pads cells)
    expect(result).toMatch(/\| Option\s+\| Description\s+\| Type\s+\| Default\s+\| Required\s+\|/);
    expect(result).toContain('`--name`');
    expect(result).toMatch(/\|\s+No\s+\|/);
    // Custom anchor IDs are stripped from heading text in the mirror
    expect(result).toContain('### neon projects create');
    expect(result).not.toContain('(#create)');
    // Synopsis
    expect(result).toContain('neon projects create [options]');
    // Subcommand table links
    expect(result).toContain('#create');
    // Inherited options appear in leaf tables; only-global commands render nothing
    expect(result).not.toContain('No options beyond the');
    // Global options include --output
    expect(result).toContain('`--output`');
    // No raw component tags survive
    expect(result).not.toContain('<CliUsage');
    expect(result).not.toContain('<CliOptions');
    expect(result).not.toContain('<CliSubcommands');
    expect(result).not.toContain('<CliGlobalOptions');
  });

  it('expands CliCommandIndex to the full static command tree', async () => {
    const file = await writeFixture(
      [
        '---',
        'title: Overview fixture',
        '---',
        '',
        '## Commands reference',
        '',
        '### Setup & context [toc-only]',
        '',
        '<CliCommandIndex />',
        '',
      ].join('\n')
    );
    const { content: result } = await processFile(file, 'https://neon.com/docs/cli');

    expect(result).toContain('## Commands reference');
    expect(result).not.toContain('Setup & context [toc-only]');
    // Every top-level command appears as a heading in the tree
    for (const name of ['projects', 'branches', 'functions', 'buckets', 'neon-auth']) {
      expect(result).toContain(`### ${name}`);
    }
    // Nested subtrees flatten to full invocations
    expect(result).toContain('neon buckets object list');
    expect(result).not.toContain('<CliCommandIndex');
  });
});

describe('FAQ markdown', () => {
  it('adds the last updated date and returns the subtitle as the summary', async () => {
    const { content, summary } = await processFile(
      'content/faqs/change-project-region.md',
      'https://neon.com/faqs/change-project-region',
      process.cwd()
    );

    expect(content).toContain(
      'No. Region is fixed at project creation. Migrate to a new project to change regions.'
    );
    // Read the FAQ's own date, so editing the FAQ (which restamps updatedOn) doesn't break the test.
    const { data } = matter(await fs.readFile('content/faqs/change-project-region.md', 'utf8'));
    const updated = new Date(data.updatedOn).toISOString().slice(0, 10);
    expect(content).toContain(`Last updated: ${updated}`);
    expect(summary).toBe(
      'No. Region is fixed at project creation. Migrate to a new project to change regions.'
    );
  });

  it('adds the last updated date to docs pages but no summary', async () => {
    const { data } = matter(await fs.readFile('content/docs/guides/prisma.md', 'utf-8'));
    const { content, summary } = await processFile(
      'content/docs/guides/prisma.md',
      'https://neon.com/docs/guides/prisma',
      process.cwd()
    );

    expect(content).toContain(
      `Last updated: ${new Date(data.updatedOn).toISOString().slice(0, 10)}`
    );
    expect(summary).toBeNull();
  });

  it('leaves pages without updatedOn without a last updated line', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'no-updated-on-'));
    const file = path.join(dir, 'page.md');
    await fs.writeFile(file, '---\ntitle: No date\n---\n\nBody.\n');

    const { content } = await processFile(file, 'https://neon.com/docs/page', dir);

    expect(content).not.toContain('Last updated:');
  });

  it('lists each page summary in the route index', async () => {
    const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'faqs-index-'));
    await generateRouteIndex(
      'faqs',
      [
        { title: 'Can I change regions?', url: 'https://neon.com/faqs/a.md', summary: 'No.' },
        { title: 'No summary', url: 'https://neon.com/faqs/b.md', summary: null },
      ],
      outputDir
    );

    const index = await fs.readFile(path.join(outputDir, 'faqs.md'), 'utf-8');
    expect(index).toContain('- [Can I change regions?](https://neon.com/faqs/a.md): No.');
    expect(index).toContain('- [No summary](https://neon.com/faqs/b.md)\n');
    expect(index).toMatch(
      /^> Neon is a [^\n]*\n> Full Neon documentation index: [^\n]*\n>\n> Agent skills: /
    );
    await fs.rm(outputDir, { recursive: true, force: true });
  });
});
