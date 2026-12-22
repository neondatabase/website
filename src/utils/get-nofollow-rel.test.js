import { describe, expect, it } from 'vitest';

import getNofollowRel from './get-nofollow-rel';

describe('getNofollowRel', () => {
  it.each([
    'https://supabase.com/pricing',
    'https://supabase.com/docs/guides/platform/backups#point-in-time-recovery',
    'https://supabase.com',
    'http://www.supabase.io/docs',
    'https://your-project.supabase.co',
    'https://github.com/supabase/pg_jsonschema',
    'https://www.github.com/supabase',
    'https://github.com/supabase-community/postgres-js',
    '//supabase.com/docs',
    'https://planetscale.com/docs/concepts/branching',
    'https://app.planetscale.com',
    'https://github.com/planetscale/vitess',
    'https://nhost.io',
    'https://docs.nhost.io/platform/self-hosting/community',
    'https://my-app.auth.eu-central-1.nhost.run/v1',
    'https://github.com/nhost/nhost',
    'https://hasura.io/docs/2.0/event-triggers/overview/',
    'https://cloud.hasura.io',
    'https://my-project.hasura.app/v1/graphql',
    'https://github.com/hasura/graphql-engine',
  ])('adds nofollow for %s', (href) => {
    expect(getNofollowRel(href)).toBe('noopener noreferrer nofollow');
  });

  it('keeps existing rel tokens without duplicating nofollow', () => {
    expect(getNofollowRel('https://supabase.com', 'nofollow noopener noreferrer')).toBe(
      'nofollow noopener noreferrer'
    );
    expect(getNofollowRel('https://supabase.com', 'sponsored')).toBe('sponsored nofollow');
  });

  it.each([
    undefined,
    '/docs/introduction',
    '#supabase',
    'https://neon.com/docs/import/migrate-from-supabase',
    'https://notsupabase.com',
    'https://neon.com/docs/import/migrate-from-planetscale',
    'https://planetscale.com.example.com',
    'https://supabase.com.example.com',
    'https://github.com/supabase-communityfork/repo',
    'https://github.com/neondatabase/neon',
    'https://neon.com/docs/guides/hasura',
    'https://notnhost.io',
    'https://hasura.io.example.com',
    'https://github.com/hasura-fork/graphql-engine',
  ])('leaves %s unchanged', (href) => {
    expect(getNofollowRel(href, 'noopener noreferrer')).toBeUndefined();
  });
});
