import fs from 'fs/promises';
import os from 'os';
import path from 'path';

import { afterEach, describe, expect, it } from 'vitest';

import { authPageContent } from '../constants/auth-page-content';
import {
  functionsPageContent,
  lakebasePageContent,
  sharedBackendPlatformContent,
} from '../constants/backend-platform-page-content';
import LINKS from '../constants/links';
import { realtimePageContent } from '../constants/realtime-page-content';
import { softwareFactoryPageContent } from '../constants/software-factory-page-content';

import {
  generateBackendPlatformPageMarkdown,
  htmlToMarkdown,
  renderAiGatewayMarkdown,
  renderAuthMarkdown,
  renderFunctionsMarkdown,
  renderObjectStorageMarkdown,
  renderLakebaseMarkdown,
  renderRealtimeMarkdown,
  renderSoftwareFactoryMarkdown,
} from './generate-backend-platform-page-markdown';

const tempDirs = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => fs.rm(dir, { recursive: true, force: true })));
});

describe('backend platform page Markdown', () => {
  it('converts the FAQ HTML subset to readable Markdown', () => {
    expect(
      htmlToMarkdown('<p>Use <strong>Lakebase Postgres</strong> with <code>neon deploy</code>.</p>')
    ).toBe('Use **Lakebase Postgres** with `neon deploy`.');

    expect(
      htmlToMarkdown('<p>Options:</p><ul><li><a href="/docs/one">One</a></li><li>Two</li></ul>')
    ).toBe('Options:\n\n- [One](https://neon.com/docs/one)\n- Two');

    expect(htmlToMarkdown('<p>Use <code>&lt;T&gt;</code> as the type.</p>')).toBe(
      'Use `<T>` as the type.'
    );

    expect(htmlToMarkdown('<p>Use <code>a`b</code> and &lt;div&gt; literally.</p>')).toBe(
      'Use ``a`b`` and \\<div\\> literally.'
    );

    expect(htmlToMarkdown('<ol><li>First</li><li>Second</li></ol>')).toBe('1. First\n2. Second');

    expect(htmlToMarkdown('<ol start="3"><li>Third</li><li>Fourth</li></ol>')).toBe(
      '3. Third\n4. Fourth'
    );

    expect(htmlToMarkdown('<ul><li>Parent<ul><li>Child</li></ul></li></ul>')).toBe(
      '- Parent\n   - Child'
    );

    expect(htmlToMarkdown('<p>line<br># heading<br>- item</p>')).toBe(
      'line\n\\# heading\n\\- item'
    );

    expect(htmlToMarkdown('<p><strong> bold </strong></p>')).toBe('**bold**');

    expect(htmlToMarkdown('<p><a href="https://example.com/a)b c">Link</a></p>')).toBe(
      '[Link](https://example.com/a%29b%20c)'
    );
  });

  it('preserves the shared quotes and links the attributions with case studies', () => {
    for (const render of [renderObjectStorageMarkdown, renderRealtimeMarkdown]) {
      const markdown = render(LINKS);
      for (const { text, author, post, source } of sharedBackendPlatformContent.backedBy.quotes) {
        expect(markdown).toContain(`#### ${author}\n\n> ${text.join('')}`);
        expect(markdown).toContain(source ? `[${post}](${source})` : post);
      }
    }
  });

  it('mirrors Functions setup, linked workflows, resources and answers in page order', async () => {
    const markdown = renderFunctionsMarkdown(LINKS);
    const { setup, backendCompute, branching, templates, faqItems } = functionsPageContent;
    const prompt = await fs.readFile(setup.prompt.src, 'utf8');

    expect(markdown).toContain('# Long-running functions, right next to your database');
    expect(markdown).toContain(`\`\`\`text\n${prompt.trim()}\n\`\`\``);
    for (const { url } of [
      setup.quickstart,
      ...backendCompute.workloads,
      ...backendCompute.triggers,
      branching.guide,
    ]) {
      expect(markdown).toContain(`](https://neon.com${url})`);
    }
    expect(markdown).toContain('### Declared in `neon.ts`');
    expect(markdown).toContain('[Browse all templates](https://neon.com/functions/templates)');
    expect(markdown).toContain('https://neon.com/examples/realtime-chat');
    expect(markdown).toContain('https://neon.com/faqs/run-code-when-file-uploaded');
    const headings = [
      setup.title,
      backendCompute.label,
      branching.title,
      templates.title,
      'More resources to get started',
      'Frequently asked questions',
      'Deep dives',
      'Backend services',
    ];
    const positions = headings.map((heading) => markdown.indexOf(`## ${heading}`));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    faqItems.forEach(({ question, answer }) => {
      expect(markdown).toContain(`### ${question}\n\n${htmlToMarkdown(answer)}`);
    });
    expect(markdown).toContain('## Built for agents and the developers behind them.');
    expect(markdown).toContain('[Contact us](https://neon.com/contact-sales)');
    expect(markdown).not.toMatch(/<\/?(?:p|strong|code|a)(?:\s|>)/);
  });

  it('renders AI Gateway page content and the live model catalog', () => {
    const markdown = renderAiGatewayMarkdown(LINKS);

    expect(markdown).toContain('# Call the latest models right from your Neon backend');
    expect(markdown).toContain('## Models');
    expect(markdown).toContain('### Text models');
    expect(markdown).toContain('`gemini-3-5-flash`');
    expect(markdown).toContain('| Released |');
    expect(markdown).toContain('Inference draws down your prepaid AI Gateway credits.');
    expect(markdown).toContain('## Coding agents');
    expect(markdown).toContain(
      '- [Claude Code](https://neon.com/guides/claude-code-neon-ai-gateway): '
    );
    expect(markdown).toContain('### Hosted agent platforms');
    expect(markdown.indexOf('## Coding agents')).toBeLessThan(
      markdown.indexOf('## LLMs belong in your backend.')
    );
    expect(markdown).toContain('## Compatibility');
    expect(markdown).toContain('One API key reaches OpenAI, Anthropic, Google Gemini');
    expect(markdown).toContain('## Key facts');
    expect(markdown).toContain('- **Daily spend cap.** $20 per day');
    expect(markdown).toContain('## Built for agents and the developers behind them.');
    expect(markdown).toContain('## Trusted at scale.');
  });

  it('renders Object Storage setup, environments, resources, and FAQ in page order', () => {
    const markdown = renderObjectStorageMarkdown(LINKS);

    expect(markdown).toContain('# Files that branch with your Neon database');
    expect(markdown).toContain('Neon Object Storage is S3-compatible file storage');
    expect(markdown).toContain('[Read the docs](https://neon.com/docs/storage/overview)');
    expect(markdown).not.toContain('defineConfig');
    expect(markdown).toContain('`neon deploy`');
    expect(markdown).toContain('`.env.local`');
    expect(markdown.match(/^## .+$/gm).slice(2, 7)).toEqual([
      '## Set up Object Storage with your agent',
      '## Test on real environments.',
      '## Build with Object Storage',
      '## Frequently asked questions',
      '## Deep dives',
    ]);
    const guideUrl = 'https://neon.com/guides/safe-file-changes-neon-branching';
    expect(markdown.split(guideUrl)).toHaveLength(2);
    expect(markdown.indexOf(guideUrl)).toBeGreaterThan(markdown.indexOf('### Disposable'));
    expect(markdown.indexOf(guideUrl)).toBeLessThan(
      markdown.indexOf('## Build with Object Storage')
    );
    expect(markdown).toContain('```text\nHelp me get set up with Neon Object Storage');
    expect(markdown).toContain('(Blog post, 2026-08-06)');
    expect(markdown).toContain('### How much does Neon Object Storage cost?');
    expect(markdown).toContain(
      'Object Storage works with the rest of the Neon backend: Lakebase Postgres, Managed Better Auth, Neon Functions, and AI Gateway.'
    );
    expect(markdown).not.toContain('Your LLM branches');
    expect(markdown).not.toMatch(/<\/?(?:p|strong|code|a)(?:\s|>)/);
  });

  it('renders Auth content without confusing it with Claimable Neon', async () => {
    const markdown = renderAuthMarkdown(LINKS);
    const { setup, branching, faqItems } = authPageContent;
    const prompt = await fs.readFile(setup.prompt.src, 'utf8');

    expect(markdown).toContain('# Better Auth that branches, managed by Neon');
    expect(markdown).toContain('[Read the docs](https://neon.com/docs/auth/overview)');
    expect(markdown).toContain('Built on Better Auth');
    expect(markdown).toContain('`neon_auth`');
    expect(markdown).toContain(`\`\`\`text\n${prompt.trim()}\n\`\`\``);
    expect(markdown).toContain(`[${branching.caption}](https://neon.com${branching.guideUrl})`);
    expect(markdown).toContain(
      '[Password reset](https://neon.com/docs/auth/guides/password-reset)'
    );
    expect(markdown).toContain('https://neon.com/examples/realtime-todos');
    expect(markdown).toContain('https://neon.com/faqs/how-to-test-auth-ci-without-mocking');
    expect(markdown).toContain('Managed Better Auth works with the rest of the Neon backend:');
    const headings = [
      setup.title,
      authPageContent.benefits.title,
      branching.title,
      authPageContent.identity.title,
      'Resources to get started',
      'Frequently asked questions',
      'Deep dives',
    ];
    const positions = headings.map((heading) => markdown.indexOf(`## ${heading}`));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    faqItems.forEach(({ question, answer }) => {
      expect(markdown).toContain(`### ${question}\n\n${htmlToMarkdown(answer)}`);
    });
    expect(markdown).not.toContain('Claimable Neon for agents');
    expect(markdown).not.toMatch(/<\/?(?:p|strong|code|a)(?:\s|>)/);
  });

  it('renders the Lakebase setup prompt, resources, FAQ, and shared platform footer', async () => {
    const markdown = renderLakebaseMarkdown(LINKS);
    const { setup, faqItems, learn, deepDives, backendServices } = lakebasePageContent;

    expect(markdown).toContain('# Lakebase Postgres for apps and agents');
    expect(markdown).not.toContain('From your first five users');
    expect(markdown).toContain(LINKS.lakebaseDatabricksQuickstart);
    expect(markdown).toContain((await fs.readFile(setup.prompt.src, 'utf8')).trim());
    const positions = [
      `## ${setup.title}`,
      '## What teams are achieving with Lakebase',
      '### Instant branching',
      '### Point-in-time restore',
      '### A database built for agents',
      '## Query Postgres over HTTPS from your app',
      '### data-api.ts',
      '## Resources to get started',
      '## Frequently asked questions',
      '## Deep dives',
      '## Backend services',
      '## Trusted at scale.',
    ].map((heading) => markdown.indexOf(heading));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(markdown).toContain('${DATA_API_URL}/projects');
    expect(markdown).toContain('### Secure access');
    for (const { items } of [...learn, ...deepDives]) {
      for (const { url } of items) expect(markdown).toContain(`${url})`);
    }
    for (const { question, answer } of faqItems) {
      expect(markdown).toContain(`### ${question}\n\n${htmlToMarkdown(answer)}`);
    }
    expect(markdown).toContain(`${backendServices.title} ${backendServices.highlightedTitle}`);
    expect(markdown).not.toContain('## Built for agents and the developers behind them.');
  });

  it('formats Software Factory commands, FAQ links, and database requirements as Markdown', () => {
    const markdown = renderSoftwareFactoryMarkdown();
    const introduction = markdown.split('\n## ')[0];

    expect(introduction).toContain('](https://neon.com/functions/templates/software-factory)');
    expect(introduction).toContain('](https://neon.com/docs/ai/software-factory-starter-prompt)');
    expect(markdown).not.toContain('<a href=');
    expect(markdown).toContain('](https://neon.com/examples/github-issues-to-prs)');
    expect(markdown).toContain('```bash\nneon functions new software-factory\n```');
    expect(markdown).toContain('](https://neon.com/faqs/what-is-a-software-factory)');
    expect(markdown).toContain('| --- | --- | --- | --- |');
  });

  it('keeps the software factory FAQ linkable and mirrors every answer', () => {
    const markdown = renderSoftwareFactoryMarkdown();
    const { items } = softwareFactoryPageContent.faq;
    expect(new Set(items.map(({ id }) => id)).size).toBe(items.length);
    for (const { id, question, answer } of items) {
      expect(id).toMatch(/^[a-z0-9-]+$/);
      expect(markdown).toContain(`### ${question}\n\n${htmlToMarkdown(answer)}`);
    }
  });

  it('mirrors the Realtime agent prompt, stack links, resources, and every FAQ answer', async () => {
    const markdown = renderRealtimeMarkdown(LINKS);
    const prompt = await fs.readFile(
      path.resolve(__dirname, '../..', realtimePageContent.setup.prompt.src),
      'utf8'
    );

    expect(markdown).toContain(`\`\`\`text\n${prompt.trim()}\n\`\`\``);
    expect(markdown).toContain('](https://neon.com/docs/realtime/quickstart)');
    expect(markdown).toContain('- [Next.js](https://neon.com/docs/realtime/examples/nextjs)');
    expect(markdown).toContain('](https://neon.com/blog/neon-now-has-realtime)');
    expect(markdown).toContain(
      '](https://neon.com/faqs/supabase-realtime-alternative-live-sql-joins)'
    );
    expect(markdown).not.toContain('<a href=');
    expect(markdown).not.toMatch(/(^|[^`])``([^`]|$)/m);
    for (const { question, answer } of realtimePageContent.faqItems) {
      expect(markdown).toContain(`### ${question}\n\n${htmlToMarkdown(answer)}`);
    }
  });

  it('writes all mirrors without deleting other generated Markdown', async () => {
    const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'neon-platform-markdown-'));
    tempDirs.push(rootDir);
    const outputDir = path.join(rootDir, 'public/md');
    const sentinelPath = path.join(outputDir, 'existing.md');
    await fs.mkdir(outputDir, { recursive: true });
    await fs.writeFile(sentinelPath, 'keep me');

    const files = await generateBackendPlatformPageMarkdown(rootDir);

    const headings = {
      'functions.md': '# Long-running functions',
      'ai-gateway.md': '# Call the latest models',
      'object-storage.md': '# Files that branch with your Neon database',
      'auth-page.md': '# Better Auth that branches, managed by Neon',
      'lakebase.md': '# Lakebase Postgres for apps and agents',
      'software-factory.md': '# How to build a software factory with AI coding agents',
      'realtime.md': '# Live SQL queries, inside Postgres',
    };

    expect(files).toEqual(Object.keys(headings).map((filename) => path.join(outputDir, filename)));
    for (const file of files) {
      expect(await fs.readFile(file, 'utf8')).toContain(headings[path.basename(file)]);
    }
    expect(await fs.readFile(sentinelPath, 'utf8')).toBe('keep me');
  });

  it('mirrors the Lakebase architecture, LTAP sources, scaling examples, and customer results', () => {
    const markdown = renderLakebaseMarkdown(LINKS);
    const { architecture, ltap, autoscaling, results, dynamicDatabases } = lakebasePageContent;

    const positions = [
      `## ${results.title}`,
      `## ${architecture.title} ${architecture.highlightedTitle} ${architecture.titleAfterHighlight}`,
      `## ${autoscaling.label}`,
      `## ${dynamicDatabases.title}`,
      `## ${ltap.title}`,
      `## ${lakebasePageContent.configuration.title}`,
    ].map((heading) => markdown.indexOf(heading));
    expect(positions).not.toContain(-1);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
    expect(markdown).toContain(`${architecture.description} ${architecture.secondaryDescription}`);
    expect(markdown).toContain(`${ltap.description}\n\n${ltap.detail}\n\n${ltap.benchmark}`);
    for (const { url } of [ltap.docs, ...ltap.posts, ...autoscaling.features]) {
      expect(markdown).toContain(`${url})`);
    }
    for (const { label, description } of autoscaling.tabs) {
      expect(markdown).toContain(`### ${label}\n\n${description}`);
    }
    expect(markdown).not.toMatch(/13,024 outages|345,966 saved/);
    for (const { company, metric, outcome, quote, author, url } of results.items) {
      expect(markdown).toContain(`### ${company}: ${metric} ${outcome}`);
      expect(markdown).toContain(`> “${quote}”\n>\n> ${author}`);
      expect(markdown).toContain(`](${url})`);
    }
    for (const { guide } of dynamicDatabases.capabilities) {
      expect(markdown).toContain(`[${guide.label}](https://neon.com${guide.url})`);
    }
  });
});
