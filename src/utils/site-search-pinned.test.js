import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  PINNED_QUERIES,
  mergePinnedHits,
  normalizePinnedQuery,
  pinnedSiteSearchHits,
  pinsAboveResults,
} from './site-search-pinned';
import { parseSiteSearchHits } from './site-search-request';

const PRODUCT_PINS = {
  'ai gateway': ['https://neon.com/ai-gateway', 'https://neon.com/docs/ai-gateway/overview'],
  auth: ['https://neon.com/auth', 'https://neon.com/docs/auth/overview'],
  functions: ['https://neon.com/functions', 'https://neon.com/docs/compute/functions/overview'],
  'object storage': ['https://neon.com/object-storage', 'https://neon.com/docs/storage/overview'],
  realtime: ['https://neon.com/docs/realtime/overview'],
  lakebase: [
    'https://neon.com/lakebase',
    'https://neon.com/docs/introduction/architecture-overview',
  ],
  branching: ['https://neon.com/branching', 'https://neon.com/docs/introduction/branching'],
  'data api': ['https://neon.com/docs/data-api/overview'],
  search: ['https://neon.com/docs/ai/lakebase-search'],
};
const PRODUCT_QUERIES = Object.keys(PRODUCT_PINS);

// Product pins ship with the site-wide command palette.
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SITE_COMMAND_PALETTE', 'true');
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('normalizePinnedQuery', () => {
  it('lowercases, drops apostrophes, and turns punctuation into single spaces', () => {
    expect(normalizePinnedQuery('  Change   Log ')).toBe('change log');
    expect(normalizePinnedQuery('What’s new?')).toBe('whats new');
    expect(normalizePinnedQuery('dvdrental.zip')).toBe('dvdrental zip');
  });
});

describe('pinnedSiteSearchHits', () => {
  it('answers changelog spellings with only the changelog', () => {
    for (const query of [
      'changelog',
      'Changelog',
      'change log',
      'change-log',
      'changelogs',
      'release notes',
      "what's new",
    ]) {
      const hits = pinnedSiteSearchHits(query);
      expect(hits?.map((hit) => hit.url)).toEqual(['https://neon.com/docs/changelog']);
    }
  });

  it('answers changelog spellings with the changelog under any category filter', () => {
    for (const categories of [['docs', 'api'], ['postgresql'], ['guides'], ['changelog']]) {
      expect(pinnedSiteSearchHits('changelog', categories)?.map((hit) => hit.url)).toEqual([
        'https://neon.com/docs/changelog',
      ]);
    }
  });

  it('keeps other pinned hits to the selected categories', () => {
    expect(pinnedSiteSearchHits('pricing', ['postgresql'])).toEqual([]);
    expect(pinnedSiteSearchHits('dvdrental', ['docs'])?.map((hit) => hit.url)).toEqual([
      'https://neon.com/docs/import/import-sample-data',
    ]);
  });

  it('pins pricing and the sample database', () => {
    expect(pinnedSiteSearchHits('pricing')?.map((hit) => hit.url)).toEqual([
      'https://neon.com/pricing',
      'https://neon.com/docs/introduction/plans',
    ]);
    expect(pinnedSiteSearchHits('dvdrental.zip')?.[0]?.url).toBe(
      'https://neon.com/postgresql/getting-started/sample-database'
    );
  });

  it('pins the model catalog above search results under any category filter', () => {
    for (const query of ['models', 'Model', 'all models', 'AI Gateway models']) {
      expect(pinsAboveResults(query)).toBe(true);
      for (const categories of [undefined, ['docs', 'api'], ['blog']]) {
        expect(pinnedSiteSearchHits(query, categories)?.map((hit) => hit.url)).toEqual([
          'https://neon.com/ai-gateway#models',
        ]);
      }
    }
    for (const query of ['changelog', 'pricing', 'dvdrental', 'models json']) {
      expect(pinsAboveResults(query)).toBe(false);
    }
  });

  it('leaves every other query to search, including longer queries that contain a pinned one', () => {
    expect(pinnedSiteSearchHits('changelog march 2026')).toBeNull();
    expect(pinnedSiteSearchHits('branching from a point in time')).toBeNull();
    expect(pinnedSiteSearchHits('auth jwt')).toBeNull();
    expect(pinnedSiteSearchHits('pricing for read replicas')).toBeNull();
  });

  it('returns hits the modal accepts', () => {
    for (const query of ['changelog', 'pricing', 'dvdrental', 'models', ...PRODUCT_QUERIES]) {
      const hits = pinnedSiteSearchHits(query);
      expect(parseSiteSearchHits({ hits })).toEqual(hits);
    }
  });

  it('pins each product landing page and its docs above search results', () => {
    for (const [query, urls] of Object.entries(PRODUCT_PINS)) {
      expect(pinsAboveResults(query), query).toBe(true);
      expect(
        pinnedSiteSearchHits(query)?.map((hit) => hit.url),
        query
      ).toEqual(urls);
    }
  });

  it('matches product names however they are typed', () => {
    for (const query of [
      'AI-Gateway',
      'Object Storage',
      'Data API',
      'real-time',
      'Lakebase Search?',
    ]) {
      expect(pinsAboveResults(query), query).toBe(true);
    }
  });

  it('drops product pins outside the selected categories', () => {
    expect(pinnedSiteSearchHits('functions', ['postgresql'])).toEqual([]);
    expect(pinnedSiteSearchHits('auth', ['docs'])?.map((hit) => hit.url)).toEqual(
      PRODUCT_PINS.auth
    );
  });

  it('leaves product names to search while the command palette flag is off', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_COMMAND_PALETTE', 'false');
    for (const query of PRODUCT_QUERIES) {
      expect(pinnedSiteSearchHits(query), query).toBeNull();
      expect(pinsAboveResults(query), query).toBe(false);
    }
    expect(pinnedSiteSearchHits('pricing')?.[0]?.url).toBe('https://neon.com/pricing');
  });

  it('lists each pinned query once, already normalized', () => {
    expect(new Set(PINNED_QUERIES).size).toBe(PINNED_QUERIES.length);
    for (const query of PINNED_QUERIES) {
      expect(normalizePinnedQuery(query)).toBe(query);
    }
  });
});

describe('mergePinnedHits', () => {
  it('puts pins first and drops search hits for the same pages', () => {
    const pinned = pinnedSiteSearchHits('ai gateway');
    const fromSearch = { ...pinned[1], score: 9 };
    const other = { ...pinned[1], url: 'https://neon.com/docs/ai-gateway/models', score: 3 };
    expect(mergePinnedHits(pinned, [fromSearch, other]).map((hit) => hit.url)).toEqual([
      'https://neon.com/ai-gateway',
      'https://neon.com/docs/ai-gateway/overview',
      'https://neon.com/docs/ai-gateway/models',
    ]);
  });
});
