import { describe, expect, it } from 'vitest';

import { SITE_SEARCH_CATEGORIES } from 'utils/site-search-request';

import {
  DOCS_CATEGORIES,
  categoryIdsFor,
  docsDefaultCategories,
  pageSection,
  toCategoryOptions,
} from './palette-scope';

describe('categoryIdsFor', () => {
  it('offers the Guides and FAQs filters only on their own pages', () => {
    expect(categoryIdsFor('/docs/introduction')).not.toContain('guides');
    expect(categoryIdsFor('/docs/introduction')).not.toContain('faqs');
    expect(categoryIdsFor('/guides/next-js')).toContain('guides');
    expect(categoryIdsFor('/guides')).toContain('guides');
    expect(categoryIdsFor('/faqs/what-is-neon')).toContain('faqs');
    expect(categoryIdsFor('/')).toEqual(['docs', 'api', 'changelog', 'blog', 'postgresql']);
  });
});

describe('docsDefaultCategories', () => {
  it('keeps the per-section defaults', () => {
    expect(docsDefaultCategories('/docs/introduction')).toEqual(DOCS_CATEGORIES);
    expect(docsDefaultCategories('/postgresql/tutorial', 'postgres')).toEqual(['postgresql']);
    expect(docsDefaultCategories('/guides/next-js')).toEqual([]);
  });
});

describe('toCategoryOptions', () => {
  it('maps ids to the filter objects in site order and drops unknown ids', () => {
    expect(toCategoryOptions(['blog', 'docs', 'nope'])).toEqual([
      { id: 'docs', label: 'Docs' },
      { id: 'blog', label: 'Blog' },
    ]);
  });

  it('accepts objects and falls back to every category', () => {
    expect(toCategoryOptions([{ id: 'api', label: 'API Docs' }])).toEqual([
      { id: 'api', label: 'API Docs' },
    ]);
    expect(toCategoryOptions(undefined)).toBe(SITE_SEARCH_CATEGORIES);
  });
});

describe('pageSection', () => {
  it('returns the first path segment', () => {
    expect(pageSection('/')).toBe('home');
    expect(pageSection('/docs/introduction')).toBe('docs');
    expect(pageSection('/pricing')).toBe('pricing');
    expect(pageSection(null)).toBe('unknown');
  });
});
