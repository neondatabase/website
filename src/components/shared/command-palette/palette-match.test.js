import { describe, expect, it } from 'vitest';

import { PALETTE_ACTIONS, PALETTE_POPULAR, PALETTE_PRODUCTS } from './palette-items';
import {
  CATEGORY_LABELS,
  groupServerHits,
  matchLocalItems,
  normalizeText,
  scoreItem,
} from './palette-match';

const LOCAL_ITEMS = [...PALETTE_PRODUCTS, ...PALETTE_ACTIONS, ...PALETTE_POPULAR];
const ids = (items) => items.map(({ id }) => id);

const hit = (overrides) => ({
  url: 'https://neon.com/docs/x',
  title: 'X',
  slug: 'docs/x',
  collection: 'docs',
  category: 'docs',
  breadcrumb: ['Docs'],
  heading: '',
  excerpt: '',
  score: 1,
  ...overrides,
});

describe('normalizeText', () => {
  it('lowercases, drops accents and punctuation', () => {
    expect(normalizeText('  Café-Résumé: S3!  ')).toBe('cafe resume s3');
    expect(normalizeText(undefined)).toBe('');
  });
});

describe('matchLocalItems', () => {
  it('returns nothing for an empty or blank query', () => {
    expect(matchLocalItems('', LOCAL_ITEMS)).toEqual([]);
    expect(matchLocalItems('   ', LOCAL_ITEMS)).toEqual([]);
    expect(matchLocalItems('-/', LOCAL_ITEMS)).toEqual([]);
  });

  it('puts the AI Gateway product first for "gateway"', () => {
    expect(matchLocalItems('gateway', LOCAL_ITEMS)[0].id).toBe('ai-gateway');
    expect(matchLocalItems('gate', LOCAL_ITEMS)[0].id).toBe('ai-gateway');
  });

  it('matches word prefixes, not substrings', () => {
    const items = [
      { id: 'a', title: 'Object Storage', keywords: [] },
      { id: 'b', title: 'Restore', keywords: [] },
    ];
    expect(ids(matchLocalItems('stor', items))).toEqual(['a']);
    expect(ids(matchLocalItems('tore', items))).toEqual([]);
  });

  it('needs every query word to match somewhere', () => {
    expect(ids(matchLocalItems('object storage', LOCAL_ITEMS))[0]).toBe('object-storage');
    expect(matchLocalItems('object zebra', LOCAL_ITEMS)).toEqual([]);
  });

  it('ranks title over keywords over description', () => {
    const items = [
      { id: 'description', title: 'One', description: 'about vectors', keywords: [] },
      { id: 'keyword', title: 'Two', keywords: ['vectors'] },
      { id: 'title', title: 'Vectors', keywords: [] },
    ];
    expect(ids(matchLocalItems('vectors', items))).toEqual(['title', 'keyword', 'description']);
  });

  it('ranks an exact word above a prefix, and a title starting with the query higher still', () => {
    const items = [
      { id: 'prefix', title: 'About branches', keywords: [] },
      { id: 'exact', title: 'Use branch', keywords: [] },
      { id: 'starts', title: 'Branch restore', keywords: [] },
    ];
    expect(ids(matchLocalItems('branch', items))).toEqual(['starts', 'exact', 'prefix']);
  });

  it('matches multi-word keywords and is accent and case insensitive', () => {
    expect(matchLocalItems('Connection String', LOCAL_ITEMS)[0].id).toBe('connection-string');
    expect(matchLocalItems('dark mode', LOCAL_ITEMS)[0].id).toBe('toggle-theme');
    expect(matchLocalItems('AUTH', LOCAL_ITEMS)[0].id).toBe('auth');
  });

  it('keeps the original order for ties and honours limit', () => {
    const items = [
      { id: 'first', title: 'Neon CLI', keywords: [] },
      { id: 'second', title: 'Neon MCP', keywords: [] },
      { id: 'third', title: 'Neon API', keywords: [] },
    ];
    expect(ids(matchLocalItems('neon', items))).toEqual(['first', 'second', 'third']);
    expect(ids(matchLocalItems('neon', items, { limit: 2 }))).toEqual(['first', 'second']);
    expect(matchLocalItems('neon', items, { limit: 0 })).toEqual([]);
  });

  it('copes with items missing keywords or description', () => {
    expect(ids(matchLocalItems('changelog', PALETTE_POPULAR))).toEqual(['changelog']);
    expect(scoreItem('x', { title: undefined })).toBe(0);
  });

  it('returns the item objects themselves', () => {
    const [first] = matchLocalItems('pricing', LOCAL_ITEMS);
    expect(first).toBe(PALETTE_ACTIONS.find(({ id }) => id === 'pricing'));
  });

  it('scores all local items fast', () => {
    const start = performance.now();
    for (let i = 0; i < 200; i += 1) matchLocalItems(`a${i % 10} b`, LOCAL_ITEMS);
    expect(performance.now() - start).toBeLessThan(200);
  });
});

describe('groupServerHits', () => {
  it('orders groups by their best-ranked hit and keeps hit order inside a group', () => {
    const hits = [
      hit({ url: 'https://neon.com/guides/a', category: 'guides', collection: 'guides' }),
      hit({ url: 'https://neon.com/docs/a' }),
      hit({ url: 'https://neon.com/guides/b', category: 'guides', collection: 'guides' }),
      hit({ url: 'https://neon.com/blog/a', category: 'blog', collection: 'blog' }),
      hit({ url: 'https://neon.com/docs/b' }),
    ];
    const groups = groupServerHits(hits);
    expect(groups.map(({ category }) => category)).toEqual(['guides', 'docs', 'blog']);
    expect(groups[0]).toEqual({
      category: 'guides',
      label: 'Guides',
      hits: [hits[0], hits[2]],
      total: 2,
    });
    expect(groups[1].hits).toEqual([hits[1], hits[4]]);
  });

  it('caps each group at perGroup and reports the full total', () => {
    const hits = Array.from({ length: 8 }, (_, i) => hit({ url: `https://neon.com/docs/${i}` }));
    const [docs] = groupServerHits(hits);
    expect(docs.hits).toHaveLength(5);
    expect(docs.total).toBe(8);
    expect(groupServerHits(hits, { perGroup: 2 })[0].hits).toEqual(hits.slice(0, 2));
  });

  it('gives marketing pages their own group', () => {
    const groups = groupServerHits([
      hit({ url: 'https://neon.com/pricing', collection: 'page', category: 'docs' }),
      hit({ url: 'https://neon.com/docs/introduction/plans' }),
    ]);
    expect(groups.map(({ category, label }) => [category, label])).toEqual([
      ['page', 'Pages'],
      ['docs', 'Docs'],
    ]);
  });

  it('labels every category and handles empty or bad input', () => {
    for (const [category, label] of Object.entries(CATEGORY_LABELS)) {
      const collection = category === 'page' ? 'page' : category;
      expect(groupServerHits([hit({ category, collection })])[0].label).toBe(label);
    }
    expect(groupServerHits([])).toEqual([]);
    expect(groupServerHits(undefined)).toEqual([]);
  });
});
