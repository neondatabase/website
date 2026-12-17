import { isCommandPaletteEnabled } from 'components/shared/command-palette/is-command-palette-enabled';
import SEO_DATA from 'constants/seo-data';

// Queries with one obvious destination, answered without calling site search.
// A pinned query returns only its pinned pages, unless its entry sets
// aboveResults. Matching is exact after normalizePinnedQuery, so
// "changelog march 2026" still goes to search.

const CHANGELOG = {
  url: 'https://neon.com/docs/changelog',
  title: 'Neon Changelog',
  slug: 'docs/changelog',
  collection: 'changelog',
  category: 'changelog',
  breadcrumb: ['Docs', 'Product updates'],
  heading: '',
  excerpt: 'The latest product updates from Neon, every week.',
  score: 1,
};

const MODELS = {
  url: 'https://neon.com/ai-gateway#models',
  title: 'All models',
  slug: 'ai-gateway',
  collection: 'page',
  category: 'docs',
  breadcrumb: ['AI Gateway'],
  heading: '',
  excerpt:
    'The full Neon AI Gateway model catalog. Filter by provider, sort any column, and click a model for a copy-paste quickstart.',
  score: 1,
};

const PRICING = [
  {
    url: 'https://neon.com/pricing',
    title: 'Pricing',
    slug: 'pricing',
    collection: 'page',
    category: 'docs',
    breadcrumb: [],
    heading: '',
    excerpt: 'Neon plans and prices: start for free, then pay for the compute and storage you use.',
    score: 2,
  },
  {
    url: 'https://neon.com/docs/introduction/plans',
    title: 'Neon plans',
    slug: 'docs/introduction/plans',
    collection: 'docs',
    category: 'docs',
    breadcrumb: ['Docs', 'Plans & billing'],
    heading: '',
    excerpt: 'What each Neon plan includes, its limits, and how usage is billed.',
    score: 1,
  },
];

const SAMPLE_DATABASE = [
  {
    url: 'https://neon.com/postgresql/getting-started/sample-database',
    title: 'PostgreSQL Sample Database',
    slug: 'postgresql/getting-started/sample-database',
    collection: 'tutorial',
    category: 'postgresql',
    breadcrumb: ['Learn PostgreSQL', 'PostgreSQL Quick Start'],
    heading: '',
    excerpt:
      'The dvdrental sample database used throughout the PostgreSQL tutorial, with a download link.',
    score: 3,
  },
  {
    url: 'https://neon.com/postgresql/getting-started/load-postgresql-sample-database',
    title: 'Load PostgreSQL Sample Database',
    slug: 'postgresql/getting-started/load-postgresql-sample-database',
    collection: 'tutorial',
    category: 'postgresql',
    breadcrumb: ['Learn PostgreSQL', 'PostgreSQL Quick Start'],
    heading: '',
    excerpt: 'Load dvdrental into a PostgreSQL database server.',
    score: 2,
  },
  {
    url: 'https://neon.com/docs/import/import-sample-data',
    title: 'Postgres sample data',
    slug: 'docs/import/import-sample-data',
    collection: 'docs',
    category: 'docs',
    breadcrumb: ['Docs', 'Migrate to Neon'],
    heading: '',
    excerpt: 'Download sample datasets and load them into Neon.',
    score: 1,
  },
];

// Product landing pages aren't in the neon-agent index yet (it has no `page`
// collection), so a product name pins the landing page and its docs entry point.
// They sit above search results: "functions" or "search" also match Postgres topics.
// Only with NEXT_PUBLIC_SITE_COMMAND_PALETTE on, so production search is unchanged until then.
// Retire an entry once neon-agent indexes that page.
function productPage({ url, title, excerpt }) {
  const slug = new URL(url).pathname.slice(1);
  return {
    url,
    title,
    slug,
    collection: 'page',
    category: 'docs',
    breadcrumb: ['Product'],
    heading: '',
    excerpt,
    score: 2,
  };
}

function productDocs({ url, title, breadcrumb, excerpt }) {
  const slug = new URL(url).pathname.slice(1);
  return {
    url,
    title,
    slug,
    collection: 'docs',
    category: 'docs',
    breadcrumb: ['Docs', ...breadcrumb],
    heading: '',
    excerpt,
    score: 1,
  };
}

const PRODUCTS = [
  {
    queries: ['ai gateway', 'neon ai gateway', 'gateway', 'llm gateway', 'ai gateway docs'],
    hits: [
      productPage({
        url: 'https://neon.com/ai-gateway',
        title: 'AI Gateway',
        excerpt: SEO_DATA.aiGateway.description,
      }),
      productDocs({
        url: 'https://neon.com/docs/ai-gateway/overview',
        title: 'Neon AI Gateway',
        breadcrumb: ['AI Gateway'],
        excerpt:
          'One API for open-weight and foundation models from OpenAI, Google, and more. Built into your Neon project.',
      }),
    ],
  },
  {
    queries: [
      'auth',
      'neon auth',
      'managed better auth',
      'better auth',
      'authentication',
      'user auth',
    ],
    hits: [
      productPage({
        url: 'https://neon.com/auth',
        title: 'Managed Better Auth',
        excerpt: SEO_DATA.auth.description,
      }),
      productDocs({
        url: 'https://neon.com/docs/auth/overview',
        title: 'Managed Better Auth',
        breadcrumb: ['Auth'],
        excerpt: 'Managed authentication that branches with your database.',
      }),
    ],
  },
  {
    queries: ['functions', 'neon functions', 'serverless functions', 'edge functions'],
    hits: [
      productPage({
        url: 'https://neon.com/functions',
        title: 'Functions',
        excerpt: SEO_DATA.functions.description,
      }),
      productDocs({
        url: 'https://neon.com/docs/compute/functions/overview',
        title: 'Neon Functions',
        breadcrumb: ['Functions'],
        excerpt: 'Long-running serverless functions on your Neon branch, next to your data.',
      }),
    ],
  },
  {
    queries: [
      'object storage',
      'neon object storage',
      's3',
      's3 storage',
      'blob storage',
      'file storage',
    ],
    hits: [
      productPage({
        url: 'https://neon.com/object-storage',
        title: 'Object Storage',
        excerpt: SEO_DATA.objectStorage.description,
      }),
      productDocs({
        url: 'https://neon.com/docs/storage/overview',
        title: 'Neon Object Storage',
        breadcrumb: ['Object Storage'],
        excerpt: 'Branch-aware object storage in the Neon backend.',
      }),
    ],
  },
  {
    queries: ['realtime', 'real time', 'neon realtime', 'live queries', 'live query', 'live sql'],
    hits: [
      productDocs({
        url: 'https://neon.com/docs/realtime/overview',
        title: 'Neon Realtime',
        breadcrumb: ['Realtime'],
        excerpt: "Live queries that update your app's UI the moment your data changes.",
      }),
    ],
  },
  {
    queries: ['lakebase', 'lakebase postgres', 'neon lakebase', 'what is lakebase'],
    hits: [
      productPage({
        url: 'https://neon.com/lakebase',
        title: 'Lakebase Postgres',
        excerpt: SEO_DATA.lakebase.description,
      }),
      productDocs({
        url: 'https://neon.com/docs/introduction/architecture-overview',
        title: 'The lakebase architecture',
        breadcrumb: ['Introduction'],
        excerpt: 'Inside Lakebase Postgres: decoupled compute and durable storage.',
      }),
    ],
  },
  {
    queries: [
      'branching',
      'branches',
      'database branching',
      'neon branching',
      'postgres branching',
    ],
    hits: [
      productPage({
        url: 'https://neon.com/branching',
        title: 'Branching',
        excerpt: SEO_DATA.branching.description,
      }),
      productDocs({
        url: 'https://neon.com/docs/introduction/branching',
        title: 'Branching',
        breadcrumb: ['Introduction'],
        excerpt: 'Branch your data the same way you branch your code.',
      }),
    ],
  },
  {
    queries: ['data api', 'neon data api', 'postgrest'],
    hits: [
      productDocs({
        url: 'https://neon.com/docs/data-api/overview',
        title: 'Neon Data API',
        breadcrumb: ['Data API'],
        excerpt: 'A fully managed REST interface for your Neon database.',
      }),
    ],
  },
  {
    queries: ['search', 'lakebase search', 'neon search', 'hybrid search', 'vector search'],
    hits: [
      productDocs({
        url: 'https://neon.com/docs/ai/lakebase-search',
        title: 'Lakebase Search',
        breadcrumb: ['AI'],
        excerpt: 'A search system built for agents, running inside your Postgres database.',
      }),
    ],
  },
].map((entry) => ({ ...entry, aboveResults: true, commandPaletteOnly: true }));

const PINNED = [
  ...PRODUCTS,
  {
    queries: [
      'changelog',
      'changelogs',
      'change log',
      'change logs',
      'neon changelog',
      'release notes',
      'whats new',
    ],
    hits: [CHANGELOG],
    // Readers asking for the changelog want it whatever filter is selected.
    anyCategory: true,
  },
  {
    queries: [
      'model',
      'models',
      'all models',
      'available models',
      'supported models',
      'model list',
      'models list',
      'list models',
      'model catalog',
      'ai models',
      'ai gateway models',
      'neon models',
    ],
    hits: [MODELS],
    anyCategory: true,
    // "models" also matches pages about specific models, so keep those below the catalog.
    aboveResults: true,
  },
  { queries: ['pricing', 'price', 'prices', 'neon pricing', 'plans', 'neon plans'], hits: PRICING },
  {
    queries: [
      'dvdrental',
      'dvdrental zip',
      'dvd rental',
      'sample database',
      'postgres sample database',
    ],
    hits: SAMPLE_DATABASE,
  },
];

const PINNED_BY_QUERY = new Map(
  PINNED.flatMap((entry) => entry.queries.map((query) => [query, entry]))
);

export function normalizePinnedQuery(query) {
  return query
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function pinnedEntry(query) {
  const entry = PINNED_BY_QUERY.get(normalizePinnedQuery(query));
  if (!entry || (entry.commandPaletteOnly && !isCommandPaletteEnabled())) return undefined;
  return entry;
}

export function pinnedSiteSearchHits(query, categories) {
  const entry = pinnedEntry(query);
  if (!entry) return null;
  const hits =
    entry.anyCategory || !categories
      ? entry.hits
      : entry.hits.filter((hit) => categories.includes(hit.category));
  return hits.map((hit) => ({ ...hit }));
}

export function pinsAboveResults(query) {
  return pinnedEntry(query)?.aboveResults === true;
}

// Pins first, then search hits for pages the pins don't already show.
export function mergePinnedHits(pinned, hits) {
  const pinnedUrls = new Set(pinned.map((hit) => hit.url));
  return [...pinned, ...hits.filter((hit) => !pinnedUrls.has(hit.url))];
}

// Every pinned query, for tests that check pins don't collide.
export const PINNED_QUERIES = PINNED.flatMap((entry) => entry.queries);
