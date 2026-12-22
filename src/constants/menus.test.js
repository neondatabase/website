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
