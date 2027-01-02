import { describe, expect, it } from 'vitest';

import {
  getAllGuides,
  getGuideAuthorIds,
  getGuideAuthors,
  getGuideBreadcrumbs,
  getGuideParent,
} from './api-guides';

describe('getGuideAuthorIds', () => {
  it('accepts a single author slug', () => {
    expect(getGuideAuthorIds({ author: 'rishi-raj-jain' })).toEqual(['rishi-raj-jain']);
  });

  it('accepts a list under author or authors', () => {
    expect(getGuideAuthorIds({ author: ['rishi-raj-jain', 'bobbyiliev'] })).toEqual([
      'rishi-raj-jain',
      'bobbyiliev',
    ]);
    expect(getGuideAuthorIds({ authors: ['rishi-raj-jain', 'bobbyiliev'] })).toEqual([
      'rishi-raj-jain',
      'bobbyiliev',
    ]);
  });

  it('returns an empty list when no author is set', () => {
    expect(getGuideAuthorIds({})).toEqual([]);
    expect(getGuideAuthorIds(undefined)).toEqual([]);
  });
});

describe('getGuideAuthors', () => {
  it('resolves each author from data.json in order, with a photo path', () => {
    const authors = getGuideAuthors({ authors: ['bobbyiliev', 'rishi-raj-jain'] });

    expect(authors.map(({ slug }) => slug)).toEqual(['bobbyiliev', 'rishi-raj-jain']);
    expect(authors[1]).toMatchObject({
      name: 'Rishi Raj Jain',
      photo: 'https://cdn.neonapi.io/public/guides/authors/rishi-raj-jain.jpg',
    });
  });

  it('skips author slugs that are not in data.json', () => {
    const authors = getGuideAuthors({
      authors: ['does-not-exist', 'constructor', 'rishi-raj-jain'],
    });

    expect(authors.map(({ slug }) => slug)).toEqual(['rishi-raj-jain']);
  });
});

describe('getAllGuides', () => {
  it('gives every guide a list of resolved authors', async () => {
    const guides = await getAllGuides();

    expect(guides.length).toBeGreaterThan(0);
    guides.forEach((guide) => {
      expect(guide.authors.length).toBeGreaterThan(0);
      guide.authors.forEach((author) => expect(author.name).toEqual(expect.any(String)));
    });
  });
});

describe('getGuideBreadcrumbs', () => {
  const base = [
    { title: 'Community', slug: 'community/community-intro' },
    { title: 'Guides', slug: 'guides' },
  ];

  it('links a standalone guide to the guides index only', () => {
    expect(getGuideBreadcrumbs({ title: 'Any guide' })).toEqual(base);
  });

  it('adds the main guide and the current guide for a guide in a series', () => {
    expect(
      getGuideBreadcrumbs({
        title: 'Neon vs Amazon RDS: Storage',
        breadcrumbTitle: 'Storage',
        parentGuide: 'neon-vs-rds',
      })
    ).toEqual([
      ...base,
      { title: 'Neon vs Amazon RDS', href: '/guides/neon-vs-rds' },
      { title: 'Storage' },
    ]);
  });

  it('ignores a parent guide that does not exist', () => {
    expect(getGuideParent({ parentGuide: 'does-not-exist' })).toBeNull();
  });
});
