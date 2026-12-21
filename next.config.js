const withBundleAnalyzer = require('@next/bundle-analyzer')({
  enabled: process.env.ANALYZE === 'true',
});

const { SITEMAP_MD } = require('./src/constants/agent-discovery');
const { CONTENT_ROUTES, GENERATED_PAGE_MARKDOWN_PATHS } = require('./src/constants/content');
const { getAllPosts, getAllChangelogs } = require('./src/utils/api-docs');
const generateChangelogPath = require('./src/utils/generate-changelog-path');
const generateDocPagePath = require('./src/utils/generate-doc-page-path');

const defaultConfig = {
  poweredByHeader: false,
  transpilePackages: ['geist', 'react-icons'],
  outputFileTracingExcludes: {
    '*': ['./public/**'],
  },
  outputFileTracingIncludes: {
    '*': ['./public/**/*.svg', './public/**/*.md'],
    // OG image routes run on the Node.js runtime and read these assets from disk at
    // request time, so they must be traced into the serverless bundle. The fonts live
    // under src/ (not traced by default) and the images are otherwise dropped by the
    // ./public/** exclude above.
    '/api/og': [
      './src/fonts/esbuild/ESBuild-Medium.ttf',
      './src/fonts/inter/Inter-Regular.ttf',
      './public/images/og-image/logo.png',
      './public/images/og-image/background.png',
    ],
    '/docs/og': [
      './src/fonts/geist-mono/GeistMono-Regular.ttf',
      './src/fonts/inter/Inter-Regular.ttf',
      './public/images/og-image/logo.png',
      './public/images/og-image/docs-background.jpg',
    ],
    '/functions/templates/[id]/og': [
      './src/fonts/geist-mono/GeistMono-Regular.ttf',
      './src/fonts/inter/Inter-Regular.ttf',
      './public/images/og-image/logo.png',
      './public/images/og-image/docs-background.jpg',
      './public/images/technology-logos/neon-dark.svg',
    ],
    '/examples/[slug]/og': [
      './src/fonts/geist-mono/GeistMono-Regular.ttf',
      './src/fonts/inter/Inter-Regular.ttf',
      './public/images/og-image/logo.png',
      './public/images/og-image/docs-background.jpg',
      './content/data/examples.yaml',
    ],
    '/mcp-server/stats/og': [
      './src/fonts/geist-mono/GeistMono-Regular.ttf',
      './src/fonts/inter/Inter-Regular.ttf',
      './public/images/og-image/logo.png',
    ],
    // The blog `.md` route handler reads the blog snapshot from disk at request
    // time (unlike the blog pages, which are statically generated at build).
    // Its read path is dynamic (process.cwd() + join), so nft can't detect the
    // dependency — trace the content in explicitly or the route 502s in prod.
    '/blog/[slug]/md': [
      './content/blog/posts/**/*.md',
      './content/blog/authors/data.json',
      './content/blog/categories/data.json',
    ],
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 85, 90, 95, 99, 100],
    localPatterns: [
      {
        pathname: '/docs/og',
      },
      {
        pathname: '/**',
        search: '',
      },
    ],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    // Serve top-level index URLs (e.g. /faqs.md, /programs.md, /docs.md) as inline markdown.
    // Only non-nested routes have an index file; /docs.md is aliased to /docs/llms.txt via rewrite.
    const mdIndexHeaders = Object.keys(CONTENT_ROUTES)
      .filter((route) => !route.includes('/'))
      .map((route) => ({
        source: `/${route}.md`,
        headers: [
          { key: 'Content-Disposition', value: 'inline' },
          { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
        ],
      }));
    const generatedPageMarkdownHeaders = Object.entries(GENERATED_PAGE_MARKDOWN_PATHS).flatMap(
      ([route, destination]) =>
        [`/${route}.md`, destination].map((source) => ({
          source,
          headers: [
            { key: 'Content-Disposition', value: 'inline' },
            { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
            { key: 'X-Robots-Tag', value: 'noindex' },
          ],
        }))
    );

    return [
      {
        source: '/',
        headers: [
          {
            key: 'Cache-Control',
            value: 'max-age=0, s-maxage=31536000',
          },
          {
            key: 'Link',
            value: [
              '</.well-known/api-catalog>; rel="api-catalog"',
              '</docs/llms.txt>; rel="llms-txt"',
              '</.well-known/agent-skills/index.json>; rel="profile"',
              '</.well-known/mcp/server-card.json>; rel="mcp-server-card"',
              '</.well-known/ai-catalog.json>; rel="ai-catalog"',
            ].join(', '),
          },
        ],
      },
      {
        source: '/home',
        headers: [
          {
            key: 'Cache-Control',
            value: 'max-age=0, s-maxage=31536000',
          },
          {
            key: 'Link',
            value: [
              '</.well-known/api-catalog>; rel="api-catalog"',
              '</docs/llms.txt>; rel="llms-txt"',
              '</.well-known/agent-skills/index.json>; rel="profile"',
              '</.well-known/mcp/server-card.json>; rel="mcp-server-card"',
              '</.well-known/ai-catalog.json>; rel="ai-catalog"',
            ].join(', '),
          },
        ],
      },
      {
        source: '/fonts/:slug*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:all*(svg|jpg|png)',
        locale: false,
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, must-revalidate',
          },
        ],
      },
      {
        source: '/animations/:all*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/videos/:all*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/docs/:all*(svg|jpg|png)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/images/technology-logos/:all*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/blog/parsing-json-from-postgres-in-js',
        headers: [
          {
            key: 'Cross-Origin-Embedder-Policy',
            value: 'require-corp',
          },
          {
            key: 'Cross-Origin-Opener-Policy',
            value: 'same-origin',
          },
        ],
      },
      {
        source: `/(${Object.keys(CONTENT_ROUTES)
          .filter((r) => !r.includes('/'))
          .join('|')})/:path*.md`,
        headers: [
          {
            key: 'Content-Disposition',
            value: 'inline',
          },
          {
            key: 'Content-Type',
            value: 'text/markdown; charset=utf-8',
          },
        ],
      },
      ...mdIndexHeaders,
      ...generatedPageMarkdownHeaders,
      {
        source: '/feedback.md',
        headers: [
          { key: 'Content-Disposition', value: 'inline' },
          { key: 'Content-Type', value: 'text/markdown; charset=utf-8' },
          { key: 'X-Robots-Tag', value: 'noindex' },
        ],
      },
    ];
  },
  async redirects() {
    const docPosts = await getAllPosts();
    const changelogPosts = await getAllChangelogs();
    const docsRedirects = docPosts.filter(Boolean).reduce((acc, post) => {
      const { slug, redirectFrom: postRedirects } = post;
      if (!postRedirects || !postRedirects.length) {
        return acc;
      }

      const postRedirectsArray = postRedirects.map((redirect) => ({
        source: redirect,
        destination: generateDocPagePath(slug),
        permanent: true,
      }));

      return [...acc, ...postRedirectsArray];
    }, []);
    const changelogRedirects = changelogPosts.filter(Boolean).reduce((acc, post) => {
      const { slug, redirectFrom: postRedirects } = post;
      if (!postRedirects || !postRedirects.length) {
        return acc;
      }

      const postRedirectsArray = postRedirects.map((redirect) => ({
        source: redirect,
        destination: generateChangelogPath(slug),
        permanent: true,
      }));

      return [...acc, ...postRedirectsArray];
    }, []);

    return [
      {
        source: '/docs/guides/cloudflare_sandbox_neon_branching.png',
        destination: '/docs/guides/cloudflare_sandbox_neon_branching.jpg',
        permanent: true,
      },
      {
        source: '/pg-us-conf-raffle',
        destination: '/pg-eu-conf-raffle',
        permanent: true,
      },
      // Common paths from the logs with no page of their own; send them to the closest real page.
      {
        source: '/about',
        destination: '/about-us',
        permanent: true,
      },
      {
        source: '/contact',
        destination: '/contact-sales',
        permanent: true,
      },
      {
        source: '/contact-us',
        destination: '/contact-sales',
        permanent: true,
      },
      {
        source: '/leadership',
        destination: '/about-us',
        permanent: true,
      },
      {
        source: '/people',
        destination: '/about-us',
        permanent: true,
      },
      {
        source: '/our-team',
        destination: '/about-us',
        permanent: true,
      },
      ...['/plans', '/pricing/plans', '/pro', '/upgrade', '/premium', '/docs/pricing'].map(
        (source) => ({
          source,
          destination: '/pricing',
          permanent: true,
        })
      ),
      // Docs URLs that agents guess and that 404 (Vercel request logs). Redirects that
      // land on a heading or outside /docs live here; the rest are redirectFrom entries.
      {
        source: '/docs/storage/limits',
        destination: '/docs/storage/overview#limits',
        permanent: true,
      },
      {
        source: '/docs/introduction/change-plan',
        destination: '/docs/introduction/manage-billing#change-your-plan',
        permanent: true,
      },
      {
        source: '/docs/introduction/what-is-neon',
        destination: '/docs',
        permanent: true,
      },
      ...['/developer', '/developers'].map((source) => ({
        source,
        destination: '/docs',
        permanent: true,
      })),
      {
        source: '/api',
        destination: '/docs/reference/api',
        permanent: true,
      },
      {
        source: '/agent',
        destination: '/docs/ai/agent-setup',
        permanent: true,
      },
      // Agents request AGENTS.md the way they request llms.txt.
      ...['/llms', '/AGENTS.md', '/agents.md'].map((source) => ({
        source,
        destination: '/llms.txt',
        permanent: false,
      })),
      {
        source: '/design',
        destination: '/brand',
        permanent: true,
      },
      {
        source: '/docs/sitemap.xml',
        destination: '/sitemap.xml',
        permanent: true,
      },
      {
        // The proxy maps /.well-known/agent-skills/<name>/SKILL.md to the vendored skill of the same name; there is no `postgres` skill.
        source: '/.well-known/agent-skills/postgres/SKILL.md',
        destination: '/.well-known/agent-skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        // Legacy favicon path removed in #4345; redirect stale references to the current icon.
        source: '/favicon/favicon.png',
        destination: '/favicon/favicon.svg',
        permanent: true,
      },
      {
        source: '/guides/neondatabase-toolkit',
        destination: '/docs/reference/sdk',
        permanent: true,
      },
      {
        source: '/guides/vector-search',
        destination: '/docs/ai/lakebase-search-get-started',
        permanent: true,
      },
      {
        source: '/blog/neon-serverless-driver-on-jsr',
        destination: '/docs/serverless/serverless-driver',
        permanent: true,
      },
      {
        source: '/backend',
        destination: '/docs',
        permanent: false,
      },
      {
        source: '/cookie-policy',
        destination: 'https://www.databricks.com/legal/cookienotice',
        permanent: true,
      },
      {
        source: '/subprocessors',
        destination: 'https://www.databricks.com/legal/databricks-subprocessors',
        permanent: true,
      },
      {
        source: '/docs/use-cases/:path*',
        destination: '/use-cases',
        permanent: true,
      },
      {
        source: '/docs/get-started-with-neon/:path*',
        destination: '/docs/get-started/:path*',
        permanent: true,
      },
      {
        source: '/bm',
        destination: '/?ref=tbm-p',
        permanent: true,
      },
      {
        source: '/burningmonk',
        destination: '/?ref=tbm-p',
        permanent: true,
      },
      // Function Registry templates moved from docs to the /functions/templates marketing pages
      {
        source: '/docs/compute/functions/registry/templates',
        destination: '/functions/templates',
        permanent: true,
      },
      {
        source: '/docs/compute/functions/registry/templates/:id',
        destination: '/functions/templates/:id',
        permanent: true,
      },
      {
        source: '/docs/compute/functions/registry-templates',
        destination: '/functions/templates',
        permanent: true,
      },
      {
        source: '/docs/compute/functions/registry-templates/:id',
        destination: '/functions/templates/:id',
        permanent: true,
      },
      // Branching page redirects — old slugs deleted in PR #4374 (Jan 2026)
      {
        source: '/branching/identifying-use-case',
        destination: '/branching/introduction',
        permanent: true,
      },
      {
        source: '/branching/production-on-neon',
        destination: '/branching/production-staging-workflows',
        permanent: true,
      },
      {
        source: '/branching/branch-per-developer',
        destination: '/branching/branching-workflows-for-development',
        permanent: true,
      },
      {
        source: '/branching/branch-per-preview',
        destination: '/branching/ci-preview-workflows',
        permanent: true,
      },
      {
        source: '/branching/branch-per-test-run',
        destination: '/branching/ci-preview-workflows',
        permanent: true,
      },
      {
        source: '/branching/branches',
        destination: '/branching/foundational-concepts',
        permanent: true,
      },
      {
        source: '/branching/hierarchies',
        destination: '/branching/foundational-concepts',
        permanent: true,
      },
      {
        source: '/branching/projects',
        destination: '/branching/foundational-concepts',
        permanent: true,
      },
      {
        source: '/branching/ephemeral-environments',
        destination: '/branching/ci-preview-workflows',
        permanent: true,
      },
      {
        source: '/branching/neon-for-dev-test',
        destination: '/branching/branching-workflows-for-development',
        permanent: true,
      },
      {
        source: '/branching/resources-and-next-steps',
        destination: '/branching/introduction',
        permanent: true,
      },
      {
        source: '/yc-startups',
        destination: '/startups',
        permanent: true,
      },
      {
        source: '/yc-deal-terms',
        destination: '/startups-deal-terms',
        permanent: true,
      },
      {
        source: '/postgresql',
        destination: '/postgresql/tutorial',
        permanent: true,
      },
      // PostgreSQL URL deduplication redirects (old postgresql-xxx → xxx)
      {
        source: '/postgresql/postgresql-18/:path*',
        destination: '/postgresql/18/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-18',
        destination: '/postgresql/18',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-18-new-features',
        destination: '/postgresql/18-new-features',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-administration/:path*',
        destination: '/postgresql/administration/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-administration',
        destination: '/postgresql/administration',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-advanced',
        destination: '/postgresql/advanced',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-aggregate-functions/:path*',
        destination: '/postgresql/aggregate-functions/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-aggregate-functions',
        destination: '/postgresql/aggregate-functions',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-api',
        destination: '/postgresql/api',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-cheat-sheet',
        destination: '/postgresql/cheat-sheet',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-csharp/:path*',
        destination: '/postgresql/csharp/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-csharp',
        destination: '/postgresql/csharp',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-date-functions/:path*',
        destination: '/postgresql/date-functions/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-date-functions',
        destination: '/postgresql/date-functions',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-functions',
        destination: '/postgresql/functions',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-getting-started/:path*',
        destination: '/postgresql/getting-started/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-getting-started',
        destination: '/postgresql/getting-started',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-indexes/:path*',
        destination: '/postgresql/indexes/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-indexes',
        destination: '/postgresql/indexes',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-jdbc/:path*',
        destination: '/postgresql/jdbc/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-jdbc',
        destination: '/postgresql/jdbc',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-json-functions/:path*',
        destination: '/postgresql/json-functions/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-json-functions',
        destination: '/postgresql/json-functions',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-math-functions/:path*',
        destination: '/postgresql/math-functions/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-math-functions',
        destination: '/postgresql/math-functions',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-php/:path*',
        destination: '/postgresql/php/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-php',
        destination: '/postgresql/php',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-plpgsql/:path*',
        destination: '/postgresql/plpgsql/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-plpgsql',
        destination: '/postgresql/plpgsql',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-python/:path*',
        destination: '/postgresql/python/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-python',
        destination: '/postgresql/python',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-string-functions/:path*',
        destination: '/postgresql/string-functions/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-string-functions',
        destination: '/postgresql/string-functions',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-triggers/:path*',
        destination: '/postgresql/triggers/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-triggers',
        destination: '/postgresql/triggers',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-tutorial/:path*',
        destination: '/postgresql/tutorial/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-tutorial',
        destination: '/postgresql/tutorial',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-views/:path*',
        destination: '/postgresql/views/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-views',
        destination: '/postgresql/views',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-window-function/:path*',
        destination: '/postgresql/window-function/:path*',
        permanent: true,
      },
      {
        source: '/postgresql/postgresql-window-function',
        destination: '/postgresql/window-function',
        permanent: true,
      },
      // PostgreSQL tutorial file URL deduplication redirects
      {
        source: '/postgresql/tutorial/postgresql-add-column',
        destination: '/postgresql/tutorial/add-column',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-alias',
        destination: '/postgresql/tutorial/alias',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-all',
        destination: '/postgresql/tutorial/all',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-alter-table',
        destination: '/postgresql/tutorial/alter-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-and',
        destination: '/postgresql/tutorial/and',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-any',
        destination: '/postgresql/tutorial/any',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-array',
        destination: '/postgresql/tutorial/array',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-between',
        destination: '/postgresql/tutorial/between',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-boolean',
        destination: '/postgresql/tutorial/boolean',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-bytea-data-type',
        destination: '/postgresql/tutorial/bytea-data-type',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-case',
        destination: '/postgresql/tutorial/case',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-cast',
        destination: '/postgresql/tutorial/cast',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-change-column-type',
        destination: '/postgresql/tutorial/change-column-type',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-char-varchar-text',
        destination: '/postgresql/tutorial/char-varchar-text',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-check-constraint',
        destination: '/postgresql/tutorial/check-constraint',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-coalesce',
        destination: '/postgresql/tutorial/coalesce',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-column-alias',
        destination: '/postgresql/tutorial/column-alias',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-composite-types',
        destination: '/postgresql/tutorial/composite-types',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-copy-table',
        destination: '/postgresql/tutorial/copy-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-correlated-subquery',
        destination: '/postgresql/tutorial/correlated-subquery',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-create-table-as',
        destination: '/postgresql/tutorial/create-table-as',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-create-table',
        destination: '/postgresql/tutorial/create-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-cross-join',
        destination: '/postgresql/tutorial/cross-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-cte',
        destination: '/postgresql/tutorial/cte',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-cube',
        destination: '/postgresql/tutorial/cube',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-data-types',
        destination: '/postgresql/tutorial/data-types',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-date',
        destination: '/postgresql/tutorial/date',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-default-value',
        destination: '/postgresql/tutorial/default-value',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-delete-cascade',
        destination: '/postgresql/tutorial/delete-cascade',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-delete-join',
        destination: '/postgresql/tutorial/delete-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-delete',
        destination: '/postgresql/tutorial/delete',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-distinct-on',
        destination: '/postgresql/tutorial/distinct-on',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-double-precision-type',
        destination: '/postgresql/tutorial/double-precision-type',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-drop-column',
        destination: '/postgresql/tutorial/drop-column',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-drop-table',
        destination: '/postgresql/tutorial/drop-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-enum',
        destination: '/postgresql/tutorial/enum',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-except',
        destination: '/postgresql/tutorial/except',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-exists',
        destination: '/postgresql/tutorial/exists',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-explain',
        destination: '/postgresql/tutorial/explain',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-fetch',
        destination: '/postgresql/tutorial/fetch',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-foreign-key',
        destination: '/postgresql/tutorial/foreign-key',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-full-outer-join',
        destination: '/postgresql/tutorial/full-outer-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-generate_series',
        destination: '/postgresql/tutorial/generate_series',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-generated-columns',
        destination: '/postgresql/tutorial/generated-columns',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-group-by',
        destination: '/postgresql/tutorial/group-by',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-grouping-sets',
        destination: '/postgresql/tutorial/grouping-sets',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-having',
        destination: '/postgresql/tutorial/having',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-hstore',
        destination: '/postgresql/tutorial/hstore',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-identity-column',
        destination: '/postgresql/tutorial/identity-column',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-in',
        destination: '/postgresql/tutorial/in',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-inner-join',
        destination: '/postgresql/tutorial/inner-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-insert-multiple-rows',
        destination: '/postgresql/tutorial/insert-multiple-rows',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-insert',
        destination: '/postgresql/tutorial/insert',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-integer',
        destination: '/postgresql/tutorial/integer',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-intersect',
        destination: '/postgresql/tutorial/intersect',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-interval',
        destination: '/postgresql/tutorial/interval',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-is-null',
        destination: '/postgresql/tutorial/is-null',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-isnull',
        destination: '/postgresql/tutorial/isnull',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-joins',
        destination: '/postgresql/tutorial/joins',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-json',
        destination: '/postgresql/tutorial/json',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-left-join',
        destination: '/postgresql/tutorial/left-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-like',
        destination: '/postgresql/tutorial/like',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-limit',
        destination: '/postgresql/tutorial/limit',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-merge',
        destination: '/postgresql/tutorial/merge',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-natural-join',
        destination: '/postgresql/tutorial/natural-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-not-null-constraint',
        destination: '/postgresql/tutorial/not-null-constraint',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-nullif',
        destination: '/postgresql/tutorial/nullif',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-numeric',
        destination: '/postgresql/tutorial/numeric',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-or',
        destination: '/postgresql/tutorial/or',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-order-by',
        destination: '/postgresql/tutorial/order-by',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-primary-key',
        destination: '/postgresql/tutorial/primary-key',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-random-range',
        destination: '/postgresql/tutorial/random-range',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-real-data-type',
        destination: '/postgresql/tutorial/real-data-type',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-recursive-query',
        destination: '/postgresql/tutorial/recursive-query',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-rename-column',
        destination: '/postgresql/tutorial/rename-column',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-rename-table',
        destination: '/postgresql/tutorial/rename-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-right-join',
        destination: '/postgresql/tutorial/right-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-rollup',
        destination: '/postgresql/tutorial/rollup',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-select-distinct',
        destination: '/postgresql/tutorial/select-distinct',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-select-into',
        destination: '/postgresql/tutorial/select-into',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-select',
        destination: '/postgresql/tutorial/select',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-self-join',
        destination: '/postgresql/tutorial/self-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-sequences',
        destination: '/postgresql/tutorial/sequences',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-serial',
        destination: '/postgresql/tutorial/serial',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-server-and-database-objects',
        destination: '/postgresql/tutorial/server-and-database-objects',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-subquery',
        destination: '/postgresql/tutorial/subquery',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-temporary-table',
        destination: '/postgresql/tutorial/temporary-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-time',
        destination: '/postgresql/tutorial/time',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-timestamp',
        destination: '/postgresql/tutorial/timestamp',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-transaction',
        destination: '/postgresql/tutorial/transaction',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-truncate-table',
        destination: '/postgresql/tutorial/truncate-table',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-union',
        destination: '/postgresql/tutorial/union',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-unique-constraint',
        destination: '/postgresql/tutorial/unique-constraint',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-update-join',
        destination: '/postgresql/tutorial/update-join',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-update',
        destination: '/postgresql/tutorial/update',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-upsert',
        destination: '/postgresql/tutorial/upsert',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-user-defined-data-types',
        destination: '/postgresql/tutorial/user-defined-data-types',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-uuid',
        destination: '/postgresql/tutorial/uuid',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-vs-mysql',
        destination: '/postgresql/tutorial/vs-mysql',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-where',
        destination: '/postgresql/tutorial/where',
        permanent: true,
      },
      {
        source: '/postgresql/tutorial/postgresql-xml-data-type',
        destination: '/postgresql/tutorial/xml-data-type',
        permanent: true,
      },

      // PostgreSQL subdir file URL deduplication redirects
      {
        source: '/postgresql/administration/postgresql-alter-database',
        destination: '/postgresql/administration/alter-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-alter-role',
        destination: '/postgresql/administration/alter-role',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-alter-schema',
        destination: '/postgresql/administration/alter-schema',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-alter-tablespace',
        destination: '/postgresql/administration/alter-tablespace',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-backup-database',
        destination: '/postgresql/administration/backup-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-change-password',
        destination: '/postgresql/administration/change-password',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-copy-database',
        destination: '/postgresql/administration/copy-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-create-database',
        destination: '/postgresql/administration/create-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-create-schema',
        destination: '/postgresql/administration/create-schema',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-create-tablespace',
        destination: '/postgresql/administration/create-tablespace',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-current_user',
        destination: '/postgresql/administration/current_user',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-database-indexes-table-size',
        destination: '/postgresql/administration/database-indexes-table-size',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-describe-table',
        destination: '/postgresql/administration/describe-table',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-drop-database',
        destination: '/postgresql/administration/drop-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-drop-role',
        destination: '/postgresql/administration/drop-role',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-drop-schema',
        destination: '/postgresql/administration/drop-schema',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-drop-tablespace',
        destination: '/postgresql/administration/drop-tablespace',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-grant',
        destination: '/postgresql/administration/grant',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-list-users',
        destination: '/postgresql/administration/list-users',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-password-file-pgpass',
        destination: '/postgresql/administration/password-file-pgpass',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-pg_terminate_backend',
        destination: '/postgresql/administration/pg_terminate_backend',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-rename-database',
        destination: '/postgresql/administration/rename-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-reset-password',
        destination: '/postgresql/administration/reset-password',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-restart-ubuntu',
        destination: '/postgresql/administration/restart-ubuntu',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-restore-database',
        destination: '/postgresql/administration/restore-database',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-revoke',
        destination: '/postgresql/administration/revoke',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-role-membership',
        destination: '/postgresql/administration/role-membership',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-roles',
        destination: '/postgresql/administration/roles',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-row-level-security',
        destination: '/postgresql/administration/row-level-security',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-schema',
        destination: '/postgresql/administration/schema',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-set-role',
        destination: '/postgresql/administration/set-role',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-show-databases',
        destination: '/postgresql/administration/show-databases',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-show-tables',
        destination: '/postgresql/administration/show-tables',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-uptime',
        destination: '/postgresql/administration/uptime',
        permanent: true,
      },
      {
        source: '/postgresql/administration/postgresql-version',
        destination: '/postgresql/administration/version',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-array_agg',
        destination: '/postgresql/aggregate-functions/array_agg',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-avg-function',
        destination: '/postgresql/aggregate-functions/avg-function',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-bool_and',
        destination: '/postgresql/aggregate-functions/bool_and',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-bool_or',
        destination: '/postgresql/aggregate-functions/bool_or',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-count-function',
        destination: '/postgresql/aggregate-functions/count-function',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-max-function',
        destination: '/postgresql/aggregate-functions/max-function',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-min-function',
        destination: '/postgresql/aggregate-functions/min-function',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-string_agg-function',
        destination: '/postgresql/aggregate-functions/string_agg-function',
        permanent: true,
      },
      {
        source: '/postgresql/aggregate-functions/postgresql-sum-function',
        destination: '/postgresql/aggregate-functions/sum-function',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-call-a-stored-procedure',
        destination: '/postgresql/csharp/csharp-call-a-stored-procedure',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-call-postgresql-function',
        destination: '/postgresql/csharp/csharp-call-postgresql-function',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-connect',
        destination: '/postgresql/csharp/csharp-connect',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-create-table',
        destination: '/postgresql/csharp/csharp-create-table',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-delete',
        destination: '/postgresql/csharp/csharp-delete',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-import-csv-file',
        destination: '/postgresql/csharp/csharp-import-csv-file',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-insert',
        destination: '/postgresql/csharp/csharp-insert',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-select',
        destination: '/postgresql/csharp/csharp-select',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-transaction',
        destination: '/postgresql/csharp/csharp-transaction',
        permanent: true,
      },
      {
        source: '/postgresql/csharp/postgresql-csharp-update',
        destination: '/postgresql/csharp/csharp-update',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-age',
        destination: '/postgresql/date-functions/age',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-at-time-zone',
        destination: '/postgresql/date-functions/at-time-zone',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-clock_timestamp',
        destination: '/postgresql/date-functions/clock_timestamp',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-current_date',
        destination: '/postgresql/date-functions/current_date',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-current_time',
        destination: '/postgresql/date-functions/current_time',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-current_timestamp',
        destination: '/postgresql/date-functions/current_timestamp',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-date_bin',
        destination: '/postgresql/date-functions/date_bin',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-date_part',
        destination: '/postgresql/date-functions/date_part',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-date_trunc',
        destination: '/postgresql/date-functions/date_trunc',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-extract',
        destination: '/postgresql/date-functions/extract',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-isfinite',
        destination: '/postgresql/date-functions/isfinite',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-justify_days',
        destination: '/postgresql/date-functions/justify_days',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-justify_hours',
        destination: '/postgresql/date-functions/justify_hours',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-justify_interval',
        destination: '/postgresql/date-functions/justify_interval',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-localtime',
        destination: '/postgresql/date-functions/localtime',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-localtimestamp',
        destination: '/postgresql/date-functions/localtimestamp',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-make_date',
        destination: '/postgresql/date-functions/make_date',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-make_interval',
        destination: '/postgresql/date-functions/make_interval',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-make_time',
        destination: '/postgresql/date-functions/make_time',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-now',
        destination: '/postgresql/date-functions/now',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-pg_sleep',
        destination: '/postgresql/date-functions/pg_sleep',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-statement_timestamp',
        destination: '/postgresql/date-functions/statement_timestamp',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-timeofday',
        destination: '/postgresql/date-functions/timeofday',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-to_date',
        destination: '/postgresql/date-functions/to_date',
        permanent: true,
      },
      {
        source: '/postgresql/date-functions/postgresql-to_timestamp',
        destination: '/postgresql/date-functions/to_timestamp',
        permanent: true,
      },
      {
        source: '/postgresql/getting-started/postgresql-sample-database',
        destination: '/postgresql/getting-started/sample-database',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-create-index',
        destination: '/postgresql/indexes/create-index',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-drop-index',
        destination: '/postgresql/indexes/drop-index',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-full-text-search',
        destination: '/postgresql/indexes/full-text-search',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-index-on-expression',
        destination: '/postgresql/indexes/index-on-expression',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-index-types',
        destination: '/postgresql/indexes/index-types',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-json-index',
        destination: '/postgresql/indexes/json-index',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-list-indexes',
        destination: '/postgresql/indexes/list-indexes',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-multicolumn-indexes',
        destination: '/postgresql/indexes/multicolumn-indexes',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-partial-index',
        destination: '/postgresql/indexes/partial-index',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-reindex',
        destination: '/postgresql/indexes/reindex',
        permanent: true,
      },
      {
        source: '/postgresql/indexes/postgresql-unique-index',
        destination: '/postgresql/indexes/unique-index',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-json-extract',
        destination: '/postgresql/json-functions/json-extract',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-json-path',
        destination: '/postgresql/json-functions/json-path',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb-operators',
        destination: '/postgresql/json-functions/jsonb-operators',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_agg',
        destination: '/postgresql/json-functions/jsonb_agg',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_array_elements',
        destination: '/postgresql/json-functions/jsonb_array_elements',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_array_elements_text',
        destination: '/postgresql/json-functions/jsonb_array_elements_text',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_array_length',
        destination: '/postgresql/json-functions/jsonb_array_length',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_build_array',
        destination: '/postgresql/json-functions/jsonb_build_array',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_build_object',
        destination: '/postgresql/json-functions/jsonb_build_object',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_each',
        destination: '/postgresql/json-functions/jsonb_each',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_each_text',
        destination: '/postgresql/json-functions/jsonb_each_text',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_extract_path',
        destination: '/postgresql/json-functions/jsonb_extract_path',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_extract_path_text',
        destination: '/postgresql/json-functions/jsonb_extract_path_text',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_insert',
        destination: '/postgresql/json-functions/jsonb_insert',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_object',
        destination: '/postgresql/json-functions/jsonb_object',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_object_agg',
        destination: '/postgresql/json-functions/jsonb_object_agg',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_object_keys',
        destination: '/postgresql/json-functions/jsonb_object_keys',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_path_exists',
        destination: '/postgresql/json-functions/jsonb_path_exists',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_path_query',
        destination: '/postgresql/json-functions/jsonb_path_query',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_path_query_array',
        destination: '/postgresql/json-functions/jsonb_path_query_array',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_path_query_first',
        destination: '/postgresql/json-functions/jsonb_path_query_first',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_populate_record',
        destination: '/postgresql/json-functions/jsonb_populate_record',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_populate_recordset',
        destination: '/postgresql/json-functions/jsonb_populate_recordset',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_pretty',
        destination: '/postgresql/json-functions/jsonb_pretty',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_set',
        destination: '/postgresql/json-functions/jsonb_set',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_strip_nulls',
        destination: '/postgresql/json-functions/jsonb_strip_nulls',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_to_record',
        destination: '/postgresql/json-functions/jsonb_to_record',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-jsonb_typeof',
        destination: '/postgresql/json-functions/jsonb_typeof',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-row_to_json',
        destination: '/postgresql/json-functions/row_to_json',
        permanent: true,
      },
      {
        source: '/postgresql/json-functions/postgresql-to_jsonb',
        destination: '/postgresql/json-functions/to_jsonb',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-abs',
        destination: '/postgresql/math-functions/abs',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-cbrt',
        destination: '/postgresql/math-functions/cbrt',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-ceil',
        destination: '/postgresql/math-functions/ceil',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-degrees',
        destination: '/postgresql/math-functions/degrees',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-div',
        destination: '/postgresql/math-functions/div',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-exp',
        destination: '/postgresql/math-functions/exp',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-factorial',
        destination: '/postgresql/math-functions/factorial',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-floor',
        destination: '/postgresql/math-functions/floor',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-gcd',
        destination: '/postgresql/math-functions/gcd',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-lcm',
        destination: '/postgresql/math-functions/lcm',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-ln',
        destination: '/postgresql/math-functions/ln',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-log',
        destination: '/postgresql/math-functions/log',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-min_scale',
        destination: '/postgresql/math-functions/min_scale',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-mod',
        destination: '/postgresql/math-functions/mod',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-pi-function',
        destination: '/postgresql/math-functions/pi-function',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-power',
        destination: '/postgresql/math-functions/power',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-radians',
        destination: '/postgresql/math-functions/radians',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-random',
        destination: '/postgresql/math-functions/random',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-round',
        destination: '/postgresql/math-functions/round',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-scale',
        destination: '/postgresql/math-functions/scale',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-sign',
        destination: '/postgresql/math-functions/sign',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-sqrt',
        destination: '/postgresql/math-functions/sqrt',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-trim_scale',
        destination: '/postgresql/math-functions/trim_scale',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-trunc',
        destination: '/postgresql/math-functions/trunc',
        permanent: true,
      },
      {
        source: '/postgresql/math-functions/postgresql-width_bucket',
        destination: '/postgresql/math-functions/width_bucket',
        permanent: true,
      },
      {
        source: '/postgresql/php/postgresql-blob',
        destination: '/postgresql/php/blob',
        permanent: true,
      },
      {
        source: '/postgresql/plpgsql/postgresql-create-function',
        destination: '/postgresql/plpgsql/create-function',
        permanent: true,
      },
      {
        source: '/postgresql/plpgsql/postgresql-create-procedure',
        destination: '/postgresql/plpgsql/create-procedure',
        permanent: true,
      },
      {
        source: '/postgresql/plpgsql/postgresql-drop-function',
        destination: '/postgresql/plpgsql/drop-function',
        permanent: true,
      },
      {
        source: '/postgresql/plpgsql/postgresql-drop-procedure',
        destination: '/postgresql/plpgsql/drop-procedure',
        permanent: true,
      },
      {
        source: '/postgresql/plpgsql/postgresql-exception',
        destination: '/postgresql/plpgsql/exception',
        permanent: true,
      },
      {
        source: '/postgresql/plpgsql/postgresql-stored-procedure-with-inout-parameters',
        destination: '/postgresql/plpgsql/stored-procedure-with-inout-parameters',
        permanent: true,
      },
      {
        source: '/postgresql/python/postgresql-python-call-postgresql-functions',
        destination: '/postgresql/python/python-call-postgresql-functions',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-ascii',
        destination: '/postgresql/string-functions/ascii',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-chr',
        destination: '/postgresql/string-functions/chr',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-concat-function',
        destination: '/postgresql/string-functions/concat-function',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-concat_ws',
        destination: '/postgresql/string-functions/concat_ws',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-format',
        destination: '/postgresql/string-functions/format',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-initcap',
        destination: '/postgresql/string-functions/initcap',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-left',
        destination: '/postgresql/string-functions/left',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-length-function',
        destination: '/postgresql/string-functions/length-function',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-lower',
        destination: '/postgresql/string-functions/lower',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-lpad',
        destination: '/postgresql/string-functions/lpad',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-ltrim',
        destination: '/postgresql/string-functions/ltrim',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-md5',
        destination: '/postgresql/string-functions/md5',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-position',
        destination: '/postgresql/string-functions/position',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-regexp_matches',
        destination: '/postgresql/string-functions/regexp_matches',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-repeat',
        destination: '/postgresql/string-functions/repeat',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-replace',
        destination: '/postgresql/string-functions/replace',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-reverse',
        destination: '/postgresql/string-functions/reverse',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-right',
        destination: '/postgresql/string-functions/right',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-rpad',
        destination: '/postgresql/string-functions/rpad',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-rtrim',
        destination: '/postgresql/string-functions/rtrim',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-split_part',
        destination: '/postgresql/string-functions/split_part',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-substring',
        destination: '/postgresql/string-functions/substring',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-to_char',
        destination: '/postgresql/string-functions/to_char',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-to_number',
        destination: '/postgresql/string-functions/to_number',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-translate',
        destination: '/postgresql/string-functions/translate',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-trim-function',
        destination: '/postgresql/string-functions/trim-function',
        permanent: true,
      },
      {
        source: '/postgresql/string-functions/postgresql-upper',
        destination: '/postgresql/string-functions/upper',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-after-delete-trigger',
        destination: '/postgresql/triggers/after-delete-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-after-insert-trigger',
        destination: '/postgresql/triggers/after-insert-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-after-update-trigger',
        destination: '/postgresql/triggers/after-update-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-alter-trigger',
        destination: '/postgresql/triggers/alter-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-before-delete-trigger',
        destination: '/postgresql/triggers/before-delete-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-before-insert-trigger',
        destination: '/postgresql/triggers/before-insert-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-before-truncate-trigger',
        destination: '/postgresql/triggers/before-truncate-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-before-update-trigger',
        destination: '/postgresql/triggers/before-update-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-drop-trigger',
        destination: '/postgresql/triggers/drop-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-event-trigger',
        destination: '/postgresql/triggers/event-trigger',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-instead-of-triggers',
        destination: '/postgresql/triggers/instead-of-triggers',
        permanent: true,
      },
      {
        source: '/postgresql/triggers/postgresql-trigger-when-condition',
        destination: '/postgresql/triggers/trigger-when-condition',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-alter-view',
        destination: '/postgresql/views/alter-view',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-drop-view',
        destination: '/postgresql/views/drop-view',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-list-views',
        destination: '/postgresql/views/list-views',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-materialized-views',
        destination: '/postgresql/views/materialized-views',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-recursive-view',
        destination: '/postgresql/views/recursive-view',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-updatable-views',
        destination: '/postgresql/views/updatable-views',
        permanent: true,
      },
      {
        source: '/postgresql/views/postgresql-views-with-check-option',
        destination: '/postgresql/views/views-with-check-option',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-cume_dist-function',
        destination: '/postgresql/window-function/cume_dist-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-dense_rank-function',
        destination: '/postgresql/window-function/dense_rank-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-first_value-function',
        destination: '/postgresql/window-function/first_value-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-lag-function',
        destination: '/postgresql/window-function/lag-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-last_value-function',
        destination: '/postgresql/window-function/last_value-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-lead-function',
        destination: '/postgresql/window-function/lead-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-nth_value-function',
        destination: '/postgresql/window-function/nth_value-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-ntile-function',
        destination: '/postgresql/window-function/ntile-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-percent_rank-function',
        destination: '/postgresql/window-function/percent_rank-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-rank-function',
        destination: '/postgresql/window-function/rank-function',
        permanent: true,
      },
      {
        source: '/postgresql/window-function/postgresql-row_number',
        destination: '/postgresql/window-function/row_number',
        permanent: true,
      },
      {
        source: '/blog/build-a-software-factory-for-your-growth-experiments',
        destination: '/blog/build-a-software-factory-for-your-product-experiments',
        permanent: true,
      },
      {
        source: '/blog/the-non-obviousness-of-postgres-roles',
        destination: '/blog/postgres-roles',
        permanent: true,
      },
      {
        source: '/2024-plan-updates',
        destination: '/pricing',
        permanent: true,
      },
      {
        source: '/privacy-policy',
        destination: 'https://www.databricks.com/legal/privacynotice',
        permanent: true,
      },
      {
        source: '/privacy-guide',
        destination: 'https://www.databricks.com/legal/privacynotice',
        permanent: true,
      },
      {
        source: '/terms-of-service',
        destination: '/platform-terms',
        permanent: true,
      },
      {
        source: '/dpa',
        destination: '/platform-terms#3.4',
        permanent: true,
      },
      {
        source: '/sensitive-data-terms',
        destination: 'https://www.databricks.com/legal/terms-of-use',
        permanent: true,
      },
      {
        source: '/programs/creators',
        destination: '/programs/open-source',
        permanent: true,
      },
      {
        source: '/team',
        destination: '/about-us',
        permanent: true,
      },
      {
        source: '/jobs',
        destination: 'https://www.databricks.com/company/careers',
        permanent: true,
      },
      {
        source: '/careers',
        destination: 'https://www.databricks.com/company/careers',
        permanent: true,
      },
      {
        source: '/docs/release-notes/:path*',
        destination: '/docs/changelog/:path*',
        permanent: true,
      },
      // Proxy has an error message, that suggests to read `https://neon.com/sni` for more details.
      {
        source: '/sni',
        destination: '/docs/connect/connection-errors#the-endpoint-id-is-not-specified',
        permanent: true,
      },
      // NOTE: bare `/docs` is the docs front page (src/app/(docs)/docs/page.jsx) and
      // is intentionally NOT redirected here. The middleware (src/proxy.js) answers
      // agents / Accept: markdown with /docs/llms.txt; browsers get the page.
      // The former docs home moved to `/docs`. Only the exact path redirects:
      // `/docs/introduction/*` subpages are real pages and keep their URLs.
      {
        source: '/docs/introduction',
        destination: '/docs',
        permanent: true,
      },
      // Its markdown copy goes to the markdown form of the front page (/docs.md,
      // rewritten to the curated /docs/llms.txt index below). The proxy's
      // resolveMarkdownRedirect would infer this too, but an explicit rule is
      // deterministic, unit-tested, and skips its probe fetches.
      {
        source: '/docs/introduction.md',
        destination: '/docs.md',
        permanent: true,
      },
      // The former Get started section landing was folded into the `/docs` home
      // (the home IS the Get started overview now). Only the exact path
      // redirects: `/docs/get-started/*` subpages are real pages and keep their
      // URLs.
      {
        source: '/docs/get-started',
        destination: '/docs',
        permanent: true,
      },
      // Former redirectFrom entries of content/docs/introduction.md, pointed
      // straight at the new front page so they don't double-hop.
      {
        source: '/guides/neon-azure-integration',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/guides/azure-service-connector',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/guides/azure-todo-static-web-app',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/guides/azure-functions-referral-system',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/postgres',
        destination: '/docs/postgres/index',
        permanent: true,
      },
      {
        source: '/docs/realtime',
        destination: '/docs/realtime/overview',
        permanent: true,
      },
      // Section roots. Each `/docs/<section>` path prefix is a directory under
      // `content/docs/`, not a page, so it 404s unless it is redirected here.
      // Destinations are taken from `content/docs/navigation.yaml`: the section's
      // own landing slug where the nav declares one, otherwise its first child.
      // `/docs/guides` and `/docs/workflows` are deliberately absent: neither has a
      // single landing page in the nav. `/docs/cli` and `/docs/changelog` are
      // absent because they have real root pages; `/docs/get-started` and
      // `/docs/introduction` are absent because they redirect to `/docs` (above).
      {
        source: '/docs/ai',
        destination: '/docs/ai/agent-setup',
        permanent: true,
      },
      {
        source: '/docs/ai-gateway',
        destination: '/docs/ai-gateway/overview',
        permanent: true,
      },
      // Retired AI Gateway models: send their detail pages (and .md copies) to the successor.
      ...[
        ['gpt-5', 'gpt-5-5'],
        ['gpt-5-mini', 'gpt-5-4-mini'],
        ['gpt-5-nano', 'gpt-5-4-nano'],
      ].flatMap(([from, to]) => [
        {
          source: `/docs/ai-gateway/models/${from}`,
          destination: `/docs/ai-gateway/models/${to}`,
          permanent: true,
        },
        {
          source: `/docs/ai-gateway/models/${from}.md`,
          destination: `/docs/ai-gateway/models/${to}.md`,
          permanent: true,
        },
      ]),
      {
        source: '/docs/auth',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/docs/community',
        destination: '/docs/community/community-intro',
        permanent: true,
      },
      {
        source: '/docs/compute',
        destination: '/docs/compute/functions/overview',
        permanent: true,
      },
      {
        source: '/docs/connect',
        destination: '/docs/connect/connect-intro',
        permanent: true,
      },
      {
        source: '/docs/data-api',
        destination: '/docs/data-api/overview',
        permanent: true,
      },
      {
        source: '/docs/data-types',
        destination: '/docs/data-types/introduction',
        permanent: true,
      },
      {
        source: '/docs/extensions',
        destination: '/docs/extensions/pg-extensions',
        permanent: true,
      },
      {
        source: '/docs/import',
        destination: '/docs/import/migrate-intro',
        permanent: true,
      },
      {
        source: '/docs/local',
        destination: '/docs/local/neon-local',
        permanent: true,
      },
      {
        source: '/docs/manage',
        destination: '/docs/manage/platform',
        permanent: true,
      },
      {
        source: '/docs/postgresql',
        destination: '/docs/postgresql/introduction',
        permanent: true,
      },
      {
        source: '/docs/serverless',
        destination: '/docs/serverless/serverless-driver',
        permanent: true,
      },
      {
        source: '/docs/storage',
        destination: '/docs/storage/overview',
        permanent: true,
      },
      {
        source: '/early-access',
        destination: '/',
        permanent: true,
      },
      {
        source: '/docs/introduction/early-access',
        destination: '/docs/introduction/roadmap',
        permanent: true,
      },
      {
        source: '/docs/import/migration-assistant',
        destination: '/docs/import/import-data-assistant',
        permanent: true,
      },
      {
        source: '/migration-assistance',
        destination: '/docs/import/migrate-intro',
        permanent: true,
      },
      {
        source: '/driver',
        destination: '/docs/serverless/serverless-driver',
        permanent: false,
      },
      {
        source: '/blog/databutton-neon-integration',
        destination: '/blog/riff-neon-integration',
        permanent: true,
      },
      {
        source: '/blog/postgres-autoscaling',
        destination: '/blog/scaling-serverless-postgres',
        permanent: false,
      },
      {
        source: '/blog/an-apology-and-a-recap-on-may-june-stability',
        destination: '/blog/may-june-recap',
        permanent: false,
      },
      {
        source: '/blog/recap-on-may-june-stability',
        destination: '/blog/may-june-recap',
        permanent: false,
      },
      {
        source: '/blog/migrate-your-data-from-aws-rds-aurora-to-neon',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/api-reference',
        destination: '/docs/reference/api',
        permanent: true,
      },
      {
        source: '/api-reference/v2',
        destination: '/docs/reference/api',
        permanent: true,
      },
      {
        source: '/ycmatcher',
        destination: 'https://yc-idea-matcher.vercel.app',
        permanent: true,
      },
      {
        source: '/trust',
        destination: 'https://trust.neon.com',
        permanent: true,
      },
      {
        source: '/discord',
        destination: 'https://discord.gg/N8kvBm7qH5',
        permanent: false,
      },
      {
        source: '/ping-thing',
        destination: '/demos/ping-thing',
        permanent: true,
      },
      // redirect all path that contains /docs/postgres/**/*.html to /docs/postgres/**
      {
        source: '/docs/postgres/:path*.html',
        destination: '/docs/postgres/:path*',
        permanent: true,
      },
      {
        source: '/docs/manage/endpoints',
        destination: '/docs/manage/computes',
        permanent: true,
      },
      {
        source: '/sign_in',
        destination: 'https://console.neon.tech/signup',
        permanent: true,
      },
      {
        source: '/deploy',
        destination: '/',
        permanent: true,
      },
      {
        source: '/generate-ticket',
        destination: '/',
        permanent: true,
      },
      {
        source: '/stage',
        destination: '/',
        permanent: true,
      },
      {
        source: '/changelog',
        destination: '/docs/changelog',
        permanent: false,
      },
      {
        source: '/support',
        destination: '/docs/introduction/support',
        permanent: true,
      },
      {
        source: '/early-access-program',
        destination: '/docs/introduction/roadmap',
        permanent: true,
      },
      {
        source: '/hipaa-compliance-guide',
        destination: '/docs/security/hipaa',
        permanent: true,
      },
      {
        source: '/hipaa-baa',
        destination: 'https://www.databricks.com/legal/neon-baa',
        permanent: true,
      },
      {
        source: '/baa',
        destination: 'https://www.databricks.com/legal/neon-baa',
        permanent: true,
      },
      {
        source: '/baa/signed',
        destination: 'https://ironcladapp.com/public-launch/6884048e9f9f2acee1cf6353',
        permanent: true,
      },
      {
        source: '/launchpad',
        destination: '/claimable-neon',
        permanent: false,
      },
      {
        source: '/instagres',
        destination: '/claimable-neon',
        permanent: false,
      },
      {
        source: '/claimable',
        destination: '/claimable-neon',
        permanent: false,
      },
      {
        source: '/claimable-postgres',
        destination: '/claimable-neon',
        permanent: true,
      },
      {
        source: '/docs/reference/claimable-postgres',
        destination: '/docs/reference/claimable-neon',
        permanent: true,
      },
      {
        source: '/docs/reference/claimable-postgres.md',
        destination: '/docs/reference/claimable-neon.md',
        permanent: true,
      },
      {
        source: '/docs/ai/skills/claimable-postgres',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/docs/ai/skills/claimable-postgres/:path*',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/.well-known/agent-skills/claimable-postgres',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/.well-known/agent-skills/claimable-postgres/:path*',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/.well-known/skills/claimable-postgres',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/.well-known/skills/claimable-postgres/:path*',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/agent-skills/claimable-postgres',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/agent-skills/claimable-postgres/:path*',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/skills/claimable-postgres',
        destination: '/auth.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/skills/claimable-postgres/:path*',
        destination: '/auth.md',
        permanent: true,
      },
      // Retired skills folded into neon-postgres (branching and egress references).
      {
        source: '/docs/ai/skills/neon-postgres-branches/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/.well-known/agent-skills/neon-postgres-branches/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/.well-known/skills/neon-postgres-branches/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/agent-skills/neon-postgres-branches/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/skills/neon-postgres-branches/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/docs/ai/skills/neon-postgres-egress-optimizer/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/.well-known/agent-skills/neon-postgres-egress-optimizer/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/.well-known/skills/neon-postgres-egress-optimizer/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/agent-skills/neon-postgres-egress-optimizer/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/docs/.well-known/skills/neon-postgres-egress-optimizer/:path*',
        destination: '/docs/ai/skills/neon-postgres/SKILL.md',
        permanent: true,
      },
      {
        source: '/docs/local/neon-local-vscode',
        destination: '/docs/local/neon-local-connect',
        permanent: true,
      },
      {
        source: '/docs/introduction/monitor-external-tools',
        destination: '/docs/introduction/monitoring',
        permanent: true,
      },
      {
        source: '/flow',
        destination: '/branching',
        permanent: true,
      },
      {
        source: '/flow/:path*',
        destination: '/branching/:path*',
        permanent: true,
      },
      {
        source: '/scalable-architecture',
        destination: '/',
        permanent: true,
      },
      // Legacy Neon Auth (Stack Auth) redirects to new Neon Auth docs
      {
        source: '/docs/neon-auth',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/docs/neon-auth/components/:path*',
        destination: '/docs/auth/reference/ui-components',
        permanent: true,
      },
      {
        source: '/docs/neon-auth/sdk/:path*',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/docs/neon-auth/concepts/:path*',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/docs/neon-auth/customization/:path*',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/docs/neon-auth/email-configuration',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/docs/neon-auth/permissions-roles',
        destination: '/docs/auth/overview',
        permanent: true,
      },
      {
        source: '/creators',
        destination: '/docs/community/community-intro',
        permanent: true,
      },
      {
        source: '/blog/join-the-neon-creator-program',
        destination: '/docs/community/community-intro',
        permanent: true,
      },
      {
        source: '/creators',
        destination: '/docs/community/community-intro ',
        permanent: true,
      },
      {
        source: '/blog/autoscaling-report-2025',
        destination: '/autoscaling-report',
        permanent: true,
      },
      {
        source: '/open-source',
        destination: '/programs/open-source',
        permanent: true,
      },
      {
        source: '/agents',
        destination: '/programs/agents',
        permanent: true,
      },
      {
        source: '/cost-fleets',
        destination: '/',
        permanent: true,
      },
      {
        source: '/enterprise',
        destination: 'https://www.databricks.com/product/lakebase',
        permanent: true,
      },
      {
        source: '/ai',
        destination: '/docs/ai/agent-setup',
        permanent: true,
      },
      {
        source: '/migration',
        destination: '/docs/import/migrate-intro',
        permanent: true,
      },
      {
        source: '/cli',
        destination: '/docs/cli',
        permanent: true,
      },
      {
        source: '/variable-load',
        destination: '/use-cases/bursty-workloads',
        permanent: true,
      },
      {
        source: '/partners',
        destination: 'https://neon.com/docs/guides/platform-integration-overview',
        permanent: true,
      },
      // Homepage variants redirects
      {
        source: '/all-things-open-2023',
        destination: '/',
        permanent: false,
      },
      {
        source: '/cfe',
        destination: '/',
        permanent: false,
      },
      {
        source: '/devs',
        destination: '/',
        permanent: false,
      },
      {
        source: '/education',
        destination: '/',
        permanent: false,
      },
      {
        source: '/fireship',
        destination: '/',
        permanent: false,
      },
      {
        source: '/github',
        destination: '/',
        permanent: false,
      },
      {
        source: '/last-week-in-aws',
        destination: '/',
        permanent: false,
      },
      {
        source: '/pgt',
        destination: '/',
        permanent: false,
      },
      {
        source: '/radio',
        destination: '/',
        permanent: false,
      },
      {
        source: '/stackoverflow',
        destination: '/',
        permanent: false,
      },
      {
        source: '/youtube',
        destination: '/',
        permanent: false,
      },
      {
        source: '/student',
        destination: 'https://get.neon.com/student-25',
        permanent: false,
      },
      // Deprecated Neon Azure Native ISV docs (EOL); redirect to docs home
      {
        source: '/docs/manage/azure',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/import/migrate-from-azure-native',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/azure/azure-deploy',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/azure/azure-manage',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/azure/azure-develop',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/introduction/billing-azure-marketplace',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/get-started/azure-get-started',
        destination: '/docs',
        permanent: true,
      },
      // Same deprecated Azure Native ISV slugs as raw `.md` URLs (rewrites otherwise miss file)
      {
        source: '/docs/manage/azure.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/import/migrate-from-azure-native.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/azure/azure-deploy.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/azure/azure-manage.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/azure/azure-develop.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/introduction/billing-azure-marketplace.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/docs/get-started/azure-get-started.md',
        destination: '/docs',
        permanent: true,
      },
      {
        source: '/neon-on-azure',
        destination: '/docs/guides/neon-azure-integration',
        permanent: true,
      },
      {
        source: '/msa',
        destination: '/platform-terms',
        permanent: true,
      },
      // /demos/* sub-routes (regional-latency, ping-thing) remain as external rewrites below.
      {
        source: '/demos',
        destination: '/examples',
        permanent: true,
      },
      {
        source: '/templates',
        destination: '/functions/templates',
        permanent: true,
      },
      {
        source: '/templates/:slug*',
        destination: 'https://github.com/neondatabase/examples',
        permanent: true,
      },
      {
        source: '/use-cases/multi-tb',
        destination: '/use-cases/large-databases',
        permanent: true,
      },
      {
        source: '/use-cases/serverless-apps',
        destination: '/use-cases/bursty-workloads',
        permanent: true,
      },
      {
        source: '/use-cases/variable-load',
        destination: '/use-cases/bursty-workloads',
        permanent: true,
      },
      {
        source: '/use-cases/fast-dev-workflows',
        destination: '/use-cases/branching-workflows',
        permanent: true,
      },
      {
        source: '/use-cases/dev-test',
        destination: '/use-cases/branching-workflows',
        permanent: true,
      },
      {
        source: '/use-cases/database-per-tenant',
        destination: '/platforms',
        permanent: true,
      },
      {
        source: '/use-cases/database-per-user',
        destination: '/platforms',
        permanent: true,
      },
      {
        source: '/use-cases/postgres-for-saas',
        destination: '/platforms',
        permanent: true,
      },
      ...docsRedirects,
      ...changelogRedirects,
    ];
  },
  async rewrites() {
    // Generate rewrites for AI agent markdown access
    // Maps /docs/x.md → /md/docs/x.md (internal public/md/ directory)
    const contentRewrites = Object.keys(CONTENT_ROUTES).map((route) => ({
      source: `/${route}/:path*.md`,
      destination: `/md/${route}/:path*.md`,
    }));

    // /:path*.md above requires at least one segment after the route name,
    // so /branching.md (no separator) doesn't match. Add explicit index rewrites.
    // /docs.md is excluded here: it's aliased to the canonical /docs/llms.txt index
    // below rather than a generated page-listing (see process-md-for-llms.js).
    const indexRewrites = Object.keys(CONTENT_ROUTES)
      .filter((route) => !route.includes('/') && route !== 'docs')
      .map((route) => ({
        source: `/${route}.md`,
        destination: `/md/${route}.md`,
      }));

    return {
      // beforeFiles: serve static files from public/docs/ before the
      // docs/[...slug] catch-all intercepts them
      beforeFiles: [
        { source: '/docs/:path*/llms.txt', destination: '/docs/:path*/llms.txt' },
        { source: '/docs/:path*/llms-full.txt', destination: '/docs/:path*/llms-full.txt' },
        { source: '/docs/llms-full.txt', destination: '/docs/llms-full.txt' },
        // Unlinked community-guides index. The /guides catch-all would eat this
        // without a beforeFiles identity rewrite; /docs/changelog/llms.txt is
        // already covered by /docs/:path*/llms.txt above.
        { source: '/guides/llms.txt', destination: '/guides/llms.txt' },
        // Skill discovery under /docs/ — wildcard :name handles all skills without per-skill edits.
        // Must be beforeFiles to avoid the docs/[...slug] catch-all intercepting them.
        // /docs/skill.md is a single-entrypoint alias for the primary skill (see config/skills.json).
        // Update the destination here if the primary skill changes.
        { source: '/docs/skill.md', destination: '/docs/ai/skills/neon-postgres/SKILL.md' },
        {
          source: '/docs/.well-known/agent-skills/:name/SKILL.md',
          destination: '/docs/ai/skills/:name/SKILL.md',
        },
        {
          source: '/docs/.well-known/skills/:name/SKILL.md',
          destination: '/docs/ai/skills/:name/SKILL.md',
        },
        // SKILL.md links its references relatively, so an agent that loaded it
        // from a .well-known URL requests the references there too.
        {
          source: '/docs/.well-known/agent-skills/:name/references/:file',
          destination: '/docs/ai/skills/:name/references/:file',
        },
        {
          source: '/docs/.well-known/skills/:name/references/:file',
          destination: '/docs/ai/skills/:name/references/:file',
        },
        // /docs.md serves the canonical, curated docs index (llms.txt) instead of a
        // generated page-listing. beforeFiles so the [slug] catch-all doesn't intercept it.
        { source: '/docs.md', destination: '/docs/llms.txt' },
        { source: '/blog.md', destination: '/blog/llms.txt' },
        // /feedback.md is the agent feedback discovery URL; it serves the Send feedback
        // docs page mirror. Keep in sync with CUSTOM_MARKDOWN_PATHS in ai-agent-detection.js.
        { source: '/feedback.md', destination: '/md/docs/introduction/feedback.md' },
        // Design system aliases for public/design.md (the DESIGN.md convention and the
        // brand page's .md). Keep in sync with CUSTOM_MARKDOWN_PATHS in ai-agent-detection.js.
        { source: '/DESIGN.md', destination: '/design.md' },
        { source: '/brand.md', destination: '/design.md' },
        { source: '/.well-known/design.md', destination: '/design.md' },
        ...Object.entries(GENERATED_PAGE_MARKDOWN_PATHS)
          // /auth.md is the existing Claimable Neon protocol. The Auth product
          // page exposes its separate Markdown mirror at /md/auth-page.md.
          .filter(([route]) => route !== 'auth')
          .map(([route, destination]) => ({
            source: `/${route}.md`,
            destination,
          })),
        // Index .md files (e.g. /faqs.md, /programs.md) must be beforeFiles so the
        // top-level [slug] catch-all doesn't intercept them before the rewrite fires.
        ...indexRewrites,
        // Canonical OpenAPI path probed by agent-discovery tooling (e.g. integrations.sh).
        // Aliases the published Neon API spec (the same document served at
        // /api_spec/release/v2.json) so /openapi.json resolves as application/json.
        // Must be beforeFiles for the same reason as the index .md rewrites above: as a
        // single top-level segment, /openapi.json is otherwise intercepted by the [slug]
        // catch-all (a fallback rewrite never fires → 404). Point straight at the
        // CloudFront origin the /api_spec/release/v2.json rewrite targets, since Next.js
        // does not chain rewrites (a relative /api_spec/... destination wouldn't resolve).
        {
          source: '/openapi.json',
          destination: 'https://dfv3qgd2ykmrx.cloudfront.net/api_spec/release/v2.json',
        },
      ],
      // afterFiles: runs after checking pages/public files but before dynamic routes
      // This ensures physical .md files are served first, with fallback to public/md/
      afterFiles: [
        // Serve /llms.txt and /llms-full.txt from /docs/ (canonical location is public/docs/)
        { source: '/llms.txt', destination: '/docs/llms.txt' },
        { source: '/llms-full.txt', destination: '/docs/llms-full.txt' },
        // Serve /sitemap.md and /.well-known/sitemap.md from /docs/sitemap.md (same pattern)
        ...SITEMAP_MD.aliases.map((source) => ({ source, destination: SITEMAP_MD.path })),
        // Agent skill discovery — wildcard :name handles all skills (agentskills.io 0.2.0 and v0.1.0).
        // /skill.md is a single-entrypoint alias for the primary skill (see config/skills.json).
        // Update the destination here if the primary skill changes.
        {
          source: '/.well-known/agent-skills/:name/SKILL.md',
          destination: '/docs/ai/skills/:name/SKILL.md',
        },
        {
          source: '/.well-known/skills/:name/SKILL.md',
          destination: '/docs/ai/skills/:name/SKILL.md',
        },
        {
          source: '/.well-known/agent-skills/:name/references/:file',
          destination: '/docs/ai/skills/:name/references/:file',
        },
        {
          source: '/.well-known/skills/:name/references/:file',
          destination: '/docs/ai/skills/:name/references/:file',
        },
        { source: '/skill.md', destination: '/docs/ai/skills/neon-postgres/SKILL.md' },
        { source: '/docs/changelog/:path*.md', destination: '/md/changelog/:path*.md' },
        ...contentRewrites,
      ],
      // fallback: existing rewrites for external services
      fallback: [
        {
          source: '/api_spec/release/v2.json',
          destination: 'https://dfv3qgd2ykmrx.cloudfront.net/api_spec/release/v2.json',
        },
        {
          source: '/demos/ping-thing',
          destination: 'https://ping-thing.vercel.app/demos/ping-thing',
        },
        {
          source: '/demos/ping-thing/:path*',
          destination: 'https://ping-thing.vercel.app/demos/ping-thing/:path*',
        },
        {
          source: '/demos/regional-latency',
          destination: 'https://latency-benchmarks-dashboard.vercel.app/demos/regional-latency',
        },
        {
          source: '/demos/regional-latency/:path*',
          destination:
            'https://latency-benchmarks-dashboard.vercel.app/demos/regional-latency/:path*',
        },
        // Neon tools mounted under /tools/* (each app deployed with a matching
        // basePath, so source and destination keep the prefix and assets resolve).
        {
          source: '/tools/postgres-major-version-assessment',
          destination:
            'https://neon-postgres-upgrade-assessment.vercel.app/tools/postgres-major-version-assessment',
        },
        {
          source: '/tools/postgres-major-version-assessment/:path*',
          destination:
            'https://neon-postgres-upgrade-assessment.vercel.app/tools/postgres-major-version-assessment/:path*',
        },
        {
          source: '/tools/postgres-migration',
          destination: 'https://postgres-migration-assistant.vercel.app/tools/postgres-migration',
        },
        {
          source: '/tools/postgres-migration/:path*',
          destination:
            'https://postgres-migration-assistant.vercel.app/tools/postgres-migration/:path*',
        },
        {
          source: '/ai-chat',
          destination: '/docs',
        },
      ],
    };
  },
  turbopack: {
    root: __dirname,
    rules: {
      '*.inline.svg': {
        loaders: [
          {
            loader: '@svgr/webpack',
            options: {
              svgo: true,
              svgoConfig: {
                plugins: [
                  {
                    name: 'preset-default',
                    params: {
                      overrides: {
                        removeViewBox: false,
                      },
                    },
                  },
                  'prefixIds',
                ],
              },
            },
          },
        ],
        as: '*.js',
      },
    },
    resolveAlias: {
      fs: { browser: './empty.js' },
      module: { browser: './empty.js' },
      path: { browser: './empty.js' },
      crypto: { browser: './empty.js' },
      stream: { browser: './empty.js' },
      assert: { browser: './empty.js' },
      http: { browser: './empty.js' },
      https: { browser: './empty.js' },
      os: { browser: './empty.js' },
      url: { browser: './empty.js' },
    },
  },
  env: {
    INKEEP_INTEGRATION_API_KEY: process.env.INKEEP_INTEGRATION_API_KEY,
    INKEEP_INTEGRATION_ID: process.env.INKEEP_INTEGRATION_ID,
    INKEEP_ORGANIZATION_ID: process.env.INKEEP_ORGANIZATION_ID,
  },
};

module.exports = withBundleAnalyzer(defaultConfig);
