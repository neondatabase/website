import { describe, expect, it } from 'vitest';

import isFileHref from './is-file-href';

describe('isFileHref', () => {
  it('matches internal links to files', () => {
    expect(isFileHref('/postgresqltutorial/dvdrental.zip')).toBe(true);
    expect(isFileHref('/postgresqltutorial/PostgreSQL-Cheat-Sheet.pdf')).toBe(true);
    expect(isFileHref('/api_spec/release/v2.json')).toBe(true);
    expect(isFileHref('/docs/introduction/plans.md')).toBe(true);
    expect(isFileHref('/postgresqltutorial/persons.csv?download=1')).toBe(true);
  });

  it('does not match pages', () => {
    expect(isFileHref('/docs/introduction/plans')).toBe(false);
    expect(isFileHref('/postgresql/getting-started/sample-database')).toBe(false);
    expect(isFileHref('/docs/changelog/2026-12-04')).toBe(false);
    expect(isFileHref('/')).toBe(false);
  });

  it('ignores external and missing links', () => {
    expect(isFileHref('https://neon.com/postgresqltutorial/dvdrental.zip')).toBe(false);
    expect(isFileHref(null)).toBe(false);
    expect(isFileHref(undefined)).toBe(false);
  });
});
