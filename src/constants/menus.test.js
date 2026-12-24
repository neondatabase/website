import { describe, expect, it } from 'vitest';

import MENUS from './menus';

describe('Product navigation', () => {
  it.each([
    ['Lakebase Postgres', '/lakebase'],
    ['Managed Better Auth', '/auth'],
    ['Functions', '/functions'],
    ['Object Storage', '/object-storage'],
    ['AI Gateway', '/ai-gateway'],
  ])('links %s to its product page', (title, path) => {
    const product = MENUS.header.find(({ text }) => text === 'Product');
    const items = product.sections.flatMap(({ items }) => items);

    expect(items.find((item) => item.title === title)?.to).toBe(path);
  });

  it('balances the Features column with Core Primitives and links to the feature docs', () => {
    const { sections } = MENUS.header.find(({ text }) => text === 'Product');
    const primitives = sections.find(({ title }) => title === 'Core Primitives');
    const features = sections.find(({ title }) => title === 'Features');

    expect(features.items).toHaveLength(primitives.items.length);
    expect(features.items.map(({ to }) => to)).toEqual([
      '/docs/concepts/branch-your-backend',
      '/docs/ai/agent-setup',
      '/docs/get-started/backend-overview',
      '/docs/introduction/autoscaling',
      '/docs/postgres/backup-restore/branch-restore',
      '/docs/introduction/architecture-overview',
    ]);
  });
});

describe('Solutions navigation', () => {
  it('lists software factories last in use cases with a New tag', () => {
    const solutions = MENUS.header.find(({ text }) => text === 'Solutions');
    const { items } = solutions.sections.find(({ title }) => title === 'Use cases');

    expect(items.at(-1)).toMatchObject({
      title: 'Software factories',
      to: '/software-factory',
      tag: 'New',
    });
  });
});
