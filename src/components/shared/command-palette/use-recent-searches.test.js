import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import useRecentSearches, {
  RECENT_SEARCHES_KEY,
  RECENT_SEARCHES_MAX,
  sanitizeRecent,
} from './use-recent-searches';

const page = (n) => ({ title: `Page ${n}`, href: `/docs/page-${n}`, section: 'Docs' });
const stored = () => JSON.parse(window.localStorage.getItem(RECENT_SEARCHES_KEY));

describe('useRecentSearches', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(console, 'log').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts empty and adds picks newest first', () => {
    const { result } = renderHook(() => useRecentSearches());
    expect(result.current.recent).toEqual([]);

    act(() => result.current.addRecent(page(1)));
    act(() => result.current.addRecent(page(2)));

    expect(result.current.recent).toEqual([page(2), page(1)]);
    expect(stored()).toEqual([page(2), page(1)]);
  });

  it(`keeps at most ${RECENT_SEARCHES_MAX}`, () => {
    const { result } = renderHook(() => useRecentSearches());
    for (let n = 1; n <= 7; n += 1) act(() => result.current.addRecent(page(n)));

    expect(result.current.recent).toHaveLength(RECENT_SEARCHES_MAX);
    expect(result.current.recent.map(({ href }) => href)).toEqual([
      '/docs/page-7',
      '/docs/page-6',
      '/docs/page-5',
      '/docs/page-4',
      '/docs/page-3',
    ]);
    expect(stored()).toHaveLength(RECENT_SEARCHES_MAX);
  });

  it('dedupes by href and moves a repeat pick to the top with its new title', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => result.current.addRecent(page(1)));
    act(() => result.current.addRecent(page(2)));
    act(() => result.current.addRecent({ title: 'Page one again', href: '/docs/page-1' }));

    expect(result.current.recent).toEqual([
      { title: 'Page one again', href: '/docs/page-1' },
      page(2),
    ]);
  });

  it('stores only title, href and section, never the query', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() =>
      result.current.addRecent({ ...page(1), query: 'my secret query', excerpt: 'text', id: 1 })
    );

    expect(stored()).toEqual([page(1)]);
    expect(window.localStorage.getItem(RECENT_SEARCHES_KEY)).not.toContain('secret');
  });

  it('ignores picks without a title or a safe href', () => {
    const { result } = renderHook(() => useRecentSearches());
    for (const bad of [
      null,
      'string',
      { title: '', href: '/docs/a' },
      { title: 'No href' },
      { title: 'Script', href: 'javascript:alert(1)' },
      { title: 'Protocol relative', href: '//evil.example' },
      { title: 'Backslash relative', href: '/\\evil.example' },
      { title: 'Plain http', href: 'http://neon.com/docs' },
    ]) {
      act(() => result.current.addRecent(bad));
    }
    act(() => result.current.addRecent({ title: 'Status', href: 'https://neonstatus.com' }));

    expect(result.current.recent).toEqual([{ title: 'Status', href: 'https://neonstatus.com' }]);
  });

  it('reads what an earlier visit stored', async () => {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify([page(3), page(4)]));
    const { result } = renderHook(() => useRecentSearches());

    await waitFor(() => expect(result.current.recent).toEqual([page(3), page(4)]));
  });

  it.each([
    ['invalid JSON', '{not json'],
    ['an object', '{"title":"x"}'],
    ['a string', '"hello"'],
    ['null', 'null'],
  ])('survives corrupt storage (%s)', async (_, raw) => {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, raw);
    const { result } = renderHook(() => useRecentSearches());

    await waitFor(() => expect(result.current.recent).toEqual([]));
    act(() => result.current.addRecent(page(1)));
    expect(result.current.recent).toEqual([page(1)]);
    expect(stored()).toEqual([page(1)]);
  });

  it('clears the list', () => {
    const { result } = renderHook(() => useRecentSearches());
    act(() => result.current.addRecent(page(1)));
    act(() => result.current.clearRecent());

    expect(result.current.recent).toEqual([]);
    expect(stored()).toEqual([]);
  });

  it('keeps stable addRecent and clearRecent between renders', () => {
    const { result, rerender } = renderHook(() => useRecentSearches());
    const { addRecent, clearRecent } = result.current;
    rerender();

    expect(result.current.addRecent).toBe(addRecent);
    expect(result.current.clearRecent).toBe(clearRecent);
  });
});

describe('sanitizeRecent', () => {
  it('drops bad entries, dedupes and caps a stored list', () => {
    const list = [
      page(1),
      { title: 'Bad', href: 'javascript:void(0)' },
      page(1),
      42,
      page(2),
      page(3),
      page(4),
      page(5),
      page(6),
    ];
    expect(sanitizeRecent(list)).toEqual([page(1), page(2), page(3), page(4), page(5)]);
  });
});
