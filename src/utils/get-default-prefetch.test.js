import { describe, expect, it } from 'vitest';

import getDefaultPrefetch from './get-default-prefetch';

describe('getDefaultPrefetch', () => {
  it('turns prefetch off for the changelog index', () => {
    expect(getDefaultPrefetch('/docs/changelog')).toBe(false);
    expect(getDefaultPrefetch('/docs/changelog/')).toBe(false);
    expect(getDefaultPrefetch('/docs/changelog?ref=nav')).toBe(false);
  });

  it('keeps the Next.js default for other pages', () => {
    expect(getDefaultPrefetch('/docs/changelog/2026-12-04')).toBeUndefined();
    expect(getDefaultPrefetch('/docs/introduction')).toBeUndefined();
    expect(getDefaultPrefetch('/')).toBeUndefined();
  });

  it('ignores external and missing links', () => {
    expect(getDefaultPrefetch('https://neon.com/docs/changelog')).toBeUndefined();
    expect(getDefaultPrefetch(null)).toBeUndefined();
    expect(getDefaultPrefetch(undefined)).toBeUndefined();
  });
});
