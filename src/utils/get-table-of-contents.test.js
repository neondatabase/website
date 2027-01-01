import remarkMdx from 'remark-mdx';
import remarkParse from 'remark-parse';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';
import { describe, expect, it } from 'vitest';

import remarkUniqueTabHeadingIds from 'lib/remark-unique-tab-heading-ids';

import getHeadingId from './get-heading-id';
import getTableOfContents from './get-table-of-contents';

const flattenIds = (items) =>
  items.flatMap(({ id, items: subItems }) => [id, ...(subItems ? flattenIds(subItems) : [])]);

const nodeToString = (node) =>
  typeof node.value === 'string' ? node.value : (node.children ?? []).map(nodeToString).join('');

// The ids the page renders: set by remark-unique-tab-heading-ids, or AnchorHeading's default
const getRenderedHeadingIds = (source) => {
  const processor = unified().use(remarkParse).use(remarkMdx).use(remarkUniqueTabHeadingIds);
  const tree = processor.runSync(processor.parse(source));
  const ids = [];

  visit(tree, 'heading', (node) => {
    ids.push(node.data?.hProperties?.id ?? getHeadingId(nodeToString(node)));
  });

  return ids;
};

const TABS_CONTENT = `## Set up the Worker

<Tabs labels={["Hyperdrive (recommended)", 'Neon serverless driver']}>

<TabItem>

### Create a Worker (#create-a-worker-2)

### Deploy

</TabItem>

<TabItem>

### Create a Worker (#create-a-worker-2)

### Deploy

</TabItem>

</Tabs>

<Tabs labels={tabLabels}>

<TabItem>

### Deploy

</TabItem>

</Tabs>

## Deploy
`;

describe('getTableOfContents', () => {
  it('builds nested toc with slugified ids', () => {
    const toc = getTableOfContents(['## First section', '', '### Sub section', ''].join('\n'));
    expect(toc).toHaveLength(1);
    expect(toc[0].title).toBe('First section');
    expect(toc[0].id).toBe('first-section');
    expect(toc[0].items[0].id).toBe('sub-section');
  });

  it('prefers custom ids over slugified titles', () => {
    const toc = getTableOfContents('## Long heading title (#short)\n');
    expect(toc[0].id).toBe('short');
    expect(toc[0].title).toBe('Long heading title');
  });

  it('keeps toc-only headings in the toc without rendering the marker', () => {
    const toc = getTableOfContents('## Commands reference\n\n### Setup & context [toc-only]\n');
    expect(toc[0].items[0].title).toBe('Setup & context');
    expect(toc[0].items[0].id).toBe('setup-and-context');
  });

  it('shortens full-path CLI headings with custom ids to the trailing segments', () => {
    const content = [
      '## Subcommands',
      '',
      '### neon branches restore (#restore)',
      '',
      '### neon neon-auth oauth-provider add (#oauth-provider-add)',
      '',
    ].join('\n');
    const toc = getTableOfContents(content);
    const subItems = toc[0].items;
    expect(subItems[0].title).toBe('restore');
    expect(subItems[0].id).toBe('restore');
    expect(subItems[1].title).toBe('oauth-provider add');
    expect(subItems[1].id).toBe('oauth-provider-add');
  });

  it('still shortens legacy neonctl full-path headings with custom ids', () => {
    const toc = getTableOfContents('## Subcommands\n\n### neonctl branches restore (#restore)\n');
    expect(toc[0].items[0].title).toBe('restore');
    expect(toc[0].items[0].id).toBe('restore');
  });

  it('falls back to dropping only the binary for single-command headings', () => {
    const toc = getTableOfContents('## neon connection-string (#connection-string)\n');
    expect(toc[0].title).toBe('connection-string');
  });

  it('leaves CLI headings without custom ids untouched', () => {
    const toc = getTableOfContents('## neon init\n');
    expect(toc[0].title).toBe('neon init');
  });

  it('ignores headings inside code blocks', () => {
    const content = ['```bash', '# not a heading', '```', '', '## Real heading', ''].join('\n');
    const toc = getTableOfContents(content);
    expect(toc).toHaveLength(1);
    expect(toc[0].title).toBe('Real heading');
  });

  it('links headings repeated across tab panels to the ids they render with', () => {
    const toc = getTableOfContents(TABS_CONTENT);

    expect(flattenIds(toc)).toEqual([
      'set-up-the-worker',
      'create-a-worker-2',
      'deploy-hyperdrive-recommended',
      'create-a-worker-2-neon-serverless-driver',
      'deploy-neon-serverless-driver',
      'deploy-2',
      'deploy',
    ]);
    expect(flattenIds(toc)).toEqual(getRenderedHeadingIds(TABS_CONTENT));
  });

  it("doesn't let toc-only or shared content headings take ids from tab headings", () => {
    const content = [
      '## Overview',
      '',
      '### Need help? [toc-only]',
      '',
      '<NeedHelp/>',
      '',
      '<Tabs labels={["CLI", "API"]}>',
      '',
      '<TabItem>',
      '',
      '### Need help?',
      '',
      '</TabItem>',
      '',
      '</Tabs>',
      '',
    ].join('\n');

    // NeedHelp renders its own "Need help?" heading through IncludeBlock, outside this
    // page's MDX, so the tab heading renders with the plain id
    expect(flattenIds(getTableOfContents(content))).toEqual([
      'overview',
      'need-help',
      'need-help',
      'need-help',
    ]);
  });
});
