import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GUIDES_DIR_PATH, TEMPLATE_PAGES_DIR_PATH } from 'constants/content';
import SEO_DATA from 'constants/seo-data';

import { getPostBySlug } from './api-content';
import getMetadata from './get-metadata';
import getTemplateMetadata from './get-template-metadata';

describe('getMetadata', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_DEFAULT_SITE_URL;
  const originalVercelEnv = process.env.VERCEL_ENV;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_DEFAULT_SITE_URL = 'https://neon.com';
    delete process.env.VERCEL_ENV;
  });

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_DEFAULT_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_DEFAULT_SITE_URL = originalSiteUrl;
    }

    if (originalVercelEnv === undefined) {
      delete process.env.VERCEL_ENV;
    } else {
      process.env.VERCEL_ENV = originalVercelEnv;
    }
  });

  it('defaults canonical to the Neon page URL', () => {
    const metadata = getMetadata({ pathname: '/guides/sentry-neon-mcp' });

    expect(metadata.alternates.canonical).toBe('https://neon.com/guides/sentry-neon-mcp');
    expect(metadata.openGraph.url).toBe('https://neon.com/guides/sentry-neon-mcp');
  });

  it('adds a missing leading slash instead of gluing the path onto the host', () => {
    const metadata = getMetadata({ pathname: 'storage' });

    expect(metadata.alternates.canonical).toBe('https://neon.com/storage');
    expect(metadata.openGraph.url).toBe('https://neon.com/storage');
  });

  it('gives every SEO_DATA entry a site-relative pathname', () => {
    // 404 and error only supply <title>
    const exempt = ['404', 'error'];

    Object.entries(SEO_DATA)
      .filter(([key, entry]) => !exempt.includes(key) && entry && typeof entry === 'object')
      .forEach(([key, entry]) => {
        expect(typeof entry.pathname, key).toBe('string');
        expect(entry.pathname === '' || entry.pathname.startsWith('/'), key).toBe(true);
      });
  });

  it.each([
    [SEO_DATA.functions, 'https://neon.com/functions.md'],
    [SEO_DATA.aiGateway, 'https://neon.com/ai-gateway.md'],
    [SEO_DATA.objectStorage, 'https://neon.com/object-storage.md'],
    [SEO_DATA.auth, 'https://neon.com/md/auth-page.md'],
    [SEO_DATA.lakebase, 'https://neon.com/lakebase.md'],
  ])('advertises the generated Markdown alternate', (pageSeo, markdownUrl) => {
    const metadata = getMetadata(pageSeo);

    expect(metadata.alternates.types['text/markdown']).toBe(markdownUrl);
  });

  it('uses an absolute external canonical and keeps og:url on Neon', () => {
    const metadata = getMetadata({
      pathname: '/guides/sentry-neon-functions',
      canonical: 'https://sentry.io/cookbook/monitor-neon-functions-sentry/',
    });

    expect(metadata.alternates.canonical).toBe(
      'https://sentry.io/cookbook/monitor-neon-functions-sentry/'
    );
    expect(metadata.openGraph.url).toBe('https://neon.com/guides/sentry-neon-functions');
  });

  it('rejects a relative canonical', () => {
    expect(() =>
      getMetadata({ pathname: '/guides/sentry-neon-functions', canonical: '/elsewhere' })
    ).toThrow('canonical must be an absolute HTTP(S) URL, got "/elsewhere"');
  });

  it('rejects an empty canonical', () => {
    expect(() => getMetadata({ pathname: '/guides/sentry-neon-functions', canonical: '' })).toThrow(
      'canonical must be an absolute HTTP(S) URL, got ""'
    );
  });

  it('rejects a non-HTTP canonical', () => {
    expect(() =>
      getMetadata({
        pathname: '/guides/sentry-neon-functions',
        canonical: 'ftp://example.com/guide',
      })
    ).toThrow('canonical must be an absolute HTTP(S) URL, got "ftp://example.com/guide"');
  });

  it('still points postgres pages at postgresql.org when isPostgres is set', () => {
    const metadata = getMetadata({
      pathname: '/postgresql/tutorial',
      isPostgres: true,
      currentSlug: 'tutorial',
    });

    expect(metadata.alternates.canonical).toBe('https://www.postgresql.org/docs/16/tutorial.html');
    expect(metadata.openGraph.url).toBe('https://neon.com/postgresql/tutorial');
  });

  it('derives the markdown alternate for pages with a markdown twin', () => {
    const metadata = getMetadata({ pathname: '/guides/some-guide' });

    expect(metadata.alternates.types['text/markdown']).toBe(
      'https://neon.com/guides/some-guide.md'
    );
  });

  it('prefers an explicit markdownPath over the derived one', () => {
    const metadata = getMetadata({ pathname: '/auth', markdownPath: '/md/auth-page.md' });

    expect(metadata.alternates.types['text/markdown']).toBe('https://neon.com/md/auth-page.md');
  });

  it('omits the markdown alternate for pages without a markdown twin', () => {
    const metadata = getMetadata({ pathname: '/contact-sales' });

    expect(metadata.alternates.types['text/markdown']).toBeNull();
  });

  it('keeps the meta description when an Open Graph description is set', () => {
    const metadata = getMetadata({
      pathname: '/blog/some-post',
      title: 'Search title - Neon',
      description: 'Search description',
      openGraphTitle: 'Social title',
      openGraphDescription: 'Social description',
    });

    expect(metadata.title).toBe('Search title - Neon');
    expect(metadata.description).toBe('Search description');
    expect(metadata.openGraph.title).toBe('Social title');
    expect(metadata.openGraph.description).toBe('Social description');
  });

  it('falls back to the meta title and description for Open Graph', () => {
    const metadata = getMetadata({
      pathname: '/blog/some-post',
      title: 'Search title - Neon',
      description: 'Search description',
    });

    expect(metadata.openGraph.title).toBe('Search title - Neon');
    expect(metadata.openGraph.description).toBe('Search description');
  });

  it.each([
    'use-cases/full-stack-apps',
    'use-cases/branching-workflows',
    'use-cases/bursty-workloads',
    'use-cases/large-databases',
    'use-cases/ai-agents',
    'platforms',
    'programs/agents',
  ])('uses the SEO and social card from %s frontmatter', (slug) => {
    const { data } = getPostBySlug(slug, TEMPLATE_PAGES_DIR_PATH);
    const metadata = getTemplateMetadata(slug);
    const url = `https://neon.com/${slug}`;

    expect(metadata.title).toBe(data.seo.title);
    expect(metadata.description).toBe(data.seo.description);
    expect(metadata.alternates.canonical).toBe(url);
    expect(metadata.openGraph).toMatchObject({
      url,
      title: data.seo.title,
      description: data.seo.description,
      modifiedTime: data.updatedOn,
      images: [{ url: `https://neon.com${data.image}`, alt: data.hero.alt }],
    });
  });

  it('keeps configured SEO for pages without SEO frontmatter', () => {
    const metadata = getTemplateMetadata('storage');
    expect(metadata.title).toBe(SEO_DATA.storage.title);
    expect(metadata.description).toBe(SEO_DATA.storage.description);
  });
});

describe('guide canonical frontmatter', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_DEFAULT_SITE_URL;
  const originalVercelEnv = process.env.VERCEL_ENV;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_DEFAULT_SITE_URL = 'https://neon.com';
    delete process.env.VERCEL_ENV;
  });

  afterEach(() => {
    if (originalSiteUrl === undefined) {
      delete process.env.NEXT_PUBLIC_DEFAULT_SITE_URL;
    } else {
      process.env.NEXT_PUBLIC_DEFAULT_SITE_URL = originalSiteUrl;
    }

    if (originalVercelEnv === undefined) {
      delete process.env.VERCEL_ENV;
    } else {
      process.env.VERCEL_ENV = originalVercelEnv;
    }
  });

  it('reads the Sentry Functions guide canonical and emits it', () => {
    const post = getPostBySlug('sentry-neon-functions', GUIDES_DIR_PATH);

    expect(post.data.canonical).toBe('https://sentry.io/cookbook/monitor-neon-functions-sentry/');

    const metadata = getMetadata({
      pathname: '/guides/sentry-neon-functions',
      canonical: post.data.canonical,
    });

    expect(metadata.alternates.canonical).toBe(post.data.canonical);
    expect(metadata.openGraph.url).toBe('https://neon.com/guides/sentry-neon-functions');
  });

  it('leaves a guide without canonical on the Neon URL', () => {
    const post = getPostBySlug('sentry-neon-mcp', GUIDES_DIR_PATH);

    expect(post.data.canonical).toBeUndefined();

    const metadata = getMetadata({
      pathname: '/guides/sentry-neon-mcp',
      canonical: post.data.canonical,
    });

    expect(metadata.alternates.canonical).toBe('https://neon.com/guides/sentry-neon-mcp');
  });
});
