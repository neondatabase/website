import fs from 'fs';

import { describe, expect, it } from 'vitest';

import { CHANGELOG_DIR_PATH } from '../constants/content';

import { getAllChangelogs } from './api-docs';

describe('getAllChangelogs', () => {
  // The changelog index, its infinite scroll, and the RSS feed all show entries in the order
  // this returns. glob doesn't guarantee an order, so the sort has to happen here.
  it('returns entries newest first', async () => {
    const slugs = (await getAllChangelogs()).map((post) => post.slug);
    const expected = [...slugs].sort((a, b) => b.localeCompare(a));

    expect(slugs).toEqual(expected);
  });

  it('starts with the newest changelog file', async () => {
    const newest = fs
      .readdirSync(CHANGELOG_DIR_PATH)
      .filter((file) => /^\d{4}-\d{2}-\d{2}\.md$/.test(file))
      .sort()
      .at(-1)
      .replace('.md', '');

    const [first] = await getAllChangelogs();

    expect(first.slug).toBe(newest);
  });
});
