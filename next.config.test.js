import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match';
import { prepareDestination } from 'next/dist/shared/lib/router/utils/prepare-destination';
import { describe, expect, it } from 'vitest';

import nextConfig from './next.config';

// The destination of the first rewrite that matches pathname, in Next's phase
// order and with the matcher options Next builds custom routes with.
async function resolveRewrite(pathname) {
  const { beforeFiles, afterFiles, fallback } = await nextConfig.rewrites();
  for (const { source, destination } of [...beforeFiles, ...afterFiles, ...fallback]) {
    const params = getPathMatch(source, { strict: true, removeUnnamedParams: true })(pathname);
    if (params) {
      return prepareDestination({ appendParamsToQuery: false, destination, params, query: {} })
        .newUrl;
    }
  }
  return null;
}

describe('backend platform Markdown rewrites', () => {
  it('serves public and direct Markdown mirrors with the same noindex headers', async () => {
    const headers = await nextConfig.headers();
    const functionsHeaders = headers.find(({ source }) => source === '/functions.md').headers;

    expect(functionsHeaders).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex' });
    for (const path of [
      '/md/functions.md',
      '/md/ai-gateway.md',
      '/md/object-storage.md',
      '/md/auth-page.md',
    ]) {
      expect(headers.find(({ source }) => source === path)?.headers).toEqual(functionsHeaders);
    }
  });

  it('preserves the static Claimable Neon protocol at /auth.md', async () => {
    const rewrites = await nextConfig.rewrites();
    const allRewrites = Object.values(rewrites).flat();

    expect(allRewrites.some(({ source }) => source === '/auth.md')).toBe(false);
    expect(rewrites.beforeFiles).toEqual(
      expect.arrayContaining([
        { source: '/functions.md', destination: '/md/functions.md' },
        { source: '/ai-gateway.md', destination: '/md/ai-gateway.md' },
        { source: '/object-storage.md', destination: '/md/object-storage.md' },
      ])
    );
  });
});

describe('skill discovery rewrites', () => {
  it.each([
    '/.well-known/agent-skills',
    '/docs/.well-known/agent-skills',
    '/.well-known/skills',
    '/docs/.well-known/skills',
  ])('serves every skill file under %s', async (prefix) => {
    for (const [file, target] of [
      ['neon-auth/SKILL.md', '/docs/ai/skills/neon-auth/SKILL.md'],
      [
        'neon-auth/references/managed-auth.md',
        '/docs/ai/skills/neon-auth/references/managed-auth.md',
      ],
      [
        'neon-postgres-agent-platforms/scripts/branch.ts',
        '/docs/ai/skills/neon-postgres-agent-platforms/scripts/branch.ts',
      ],
    ]) {
      expect(await resolveRewrite(`${prefix}/${file}`)).toBe(target);
    }
    expect(await resolveRewrite(`${prefix}/index.json`)).toBeNull();
  });
});
