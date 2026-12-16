const EXAMPLES_PATHNAME = '/examples';

// Order is the order of the filter tabs on /examples.
const EXAMPLE_SERVICES = {
  postgres: {
    label: 'Lakebase Postgres',
    shortLabel: 'Postgres',
    page: '/lakebase',
    docs: '/docs/postgres/overview',
  },
  auth: {
    label: 'Managed Better Auth',
    shortLabel: 'Auth',
    page: '/auth',
    docs: '/docs/auth/overview',
  },
  functions: {
    label: 'Functions',
    shortLabel: 'Functions',
    page: '/functions',
    docs: '/docs/compute/functions/overview',
  },
  'object-storage': {
    label: 'Object Storage',
    shortLabel: 'Object Storage',
    page: '/object-storage',
    docs: '/docs/storage/overview',
  },
  'ai-gateway': {
    label: 'AI Gateway',
    shortLabel: 'AI Gateway',
    page: '/ai-gateway',
    docs: '/docs/ai-gateway/overview',
  },
  realtime: {
    label: 'Realtime',
    shortLabel: 'Realtime',
    page: null,
    docs: '/docs/realtime/overview',
  },
};

const examplePageHref = (slug) => `${EXAMPLES_PATHNAME}/${slug}`;

const exampleSeoTitle = (example) => example.seoTitle || `${example.title} | Neon`;

module.exports = { EXAMPLES_PATHNAME, EXAMPLE_SERVICES, examplePageHref, exampleSeoTitle };
