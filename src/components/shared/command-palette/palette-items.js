// Curated local items for the command palette: products, quick actions and popular pages.
// Products come from the header menu (MENUS) so the palette can't drift from it.
// Pure data, no React: palette-match.js scores these as the user types.

import LINKS from 'constants/links';
import MENUS from 'constants/menus';

const productMenu = MENUS.header.find(({ text }) => text === 'Product');
const menuItems = productMenu ? productMenu.sections.flatMap(({ items }) => items) : [];

// Each product is found in the menu by its link, so a menu title change doesn't drop it.
// `title` overrides the menu title where the palette needs a fuller name.
// `docsHref` is the product's entry in the docs nav Products lane (content/docs/navigation.yaml).
const PRODUCT_SPECS = [
  {
    id: 'lakebase',
    menuTo: LINKS.lakebase,
    docsHref: LINKS.postgresOverview,
    keywords: ['postgres', 'postgresql', 'database', 'db', 'serverless', 'sql'],
  },
  {
    id: 'object-storage',
    menuTo: LINKS.objectStorage,
    docsHref: LINKS.objectStorageOverview,
    keywords: ['s3', 'storage', 'files', 'blob', 'buckets', 'uploads'],
  },
  {
    id: 'functions',
    menuTo: LINKS.functions,
    docsHref: LINKS.functionsOverview,
    keywords: ['compute', 'serverless', 'backend', 'api', 'edge', 'workers'],
  },
  {
    id: 'realtime',
    menuTo: LINKS.realtimePage,
    docsHref: LINKS.realtime,
    keywords: ['live', 'subscriptions', 'websockets', 'reactive', 'sync'],
  },
  {
    id: 'auth',
    menuTo: LINKS.authPage,
    docsHref: LINKS.authOverview,
    keywords: ['auth', 'authentication', 'login', 'users', 'sessions', 'better auth', 'sign in'],
  },
  {
    id: 'ai-gateway',
    menuTo: LINKS.aiGateway,
    docsHref: LINKS.aiGatewayOverview,
    keywords: ['ai', 'llm', 'models', 'openai', 'anthropic', 'inference', 'gateway'],
  },
  // Data API isn't in the header menu; it sits under Postgres in the docs nav.
  {
    id: 'data-api',
    title: 'Data API',
    description: 'REST API for your Postgres tables',
    href: '/docs/data-api/overview',
    keywords: ['rest', 'http', 'postgrest', 'api', 'data'],
  },
  {
    id: 'branching',
    menuTo: LINKS.branchYourBackend,
    keywords: ['branch', 'branches', 'preview', 'copy', 'dev environments'],
  },
  // Lakebase Search left the header menu; it's still in the docs nav Products lane.
  {
    id: 'lakebase-search',
    title: 'Lakebase Search',
    description: 'Vector, keyword, and hybrid search',
    href: '/docs/ai/lakebase-search',
    keywords: ['search', 'vector', 'pgvector', 'embeddings', 'hybrid', 'full-text', 'keyword'],
  },
];

const isMarketingRoute = (href) => href.startsWith('/') && !href.startsWith('/docs');

function buildProduct(spec) {
  const { id, menuTo, docsHref, title, keywords } = spec;
  if (!menuTo) return spec;
  const item = menuItems.find(({ to }) => to === menuTo);
  if (!item) return null;
  const product = {
    id,
    title: title || item.title,
    description: item.description,
    href: item.to,
    keywords,
  };
  // A secondary docs link only makes sense when the main link is a landing page.
  if (docsHref && isMarketingRoute(item.to) && docsHref !== item.to) {
    product.docsHref = docsHref;
  }
  return product;
}

export const PALETTE_PRODUCTS = PRODUCT_SPECS.map(buildProduct).filter(Boolean);

export const PALETTE_ACTIONS = [
  {
    id: 'signup',
    title: 'Sign up for free',
    description: 'Create a Neon account',
    href: LINKS.signup,
    keywords: ['register', 'create account', 'get started', 'free', 'start'],
    external: true,
  },
  {
    id: 'console',
    title: 'Open the Console',
    description: 'Log in to your Neon projects',
    href: LINKS.console,
    keywords: ['log in', 'login', 'sign in', 'dashboard', 'console', 'projects', 'account'],
    external: true,
  },
  {
    id: 'connection-string',
    title: 'Get a connection string',
    description: 'Connect from any app',
    href: '/docs/connect/connect-from-any-app',
    keywords: ['connect', 'connection string', 'database url', 'url', 'credentials', 'dsn'],
  },
  {
    id: 'pricing',
    title: 'Pricing',
    description: 'Plans and prices',
    href: LINKS.pricing,
    keywords: ['plans', 'cost', 'billing', 'price', 'free tier'],
  },
  {
    id: 'contact-sales',
    title: 'Contact sales',
    description: 'Talk to the sales team',
    href: LINKS.contactSales,
    keywords: ['sales', 'enterprise', 'demo', 'talk', 'quote'],
  },
  {
    id: 'ask-ai',
    title: 'Ask Neon AI',
    description: 'Get an answer from the docs assistant',
    action: 'ask_ai',
    keywords: ['ai', 'chat', 'assistant', 'help', 'question', 'ask'],
  },
  {
    id: 'status',
    title: 'Neon status',
    description: 'Service status and incidents',
    href: LINKS.status,
    keywords: ['status', 'uptime', 'incident', 'outage', 'down'],
    external: true,
  },
  {
    id: 'discord',
    title: 'Join Discord',
    description: 'Ask the community',
    href: LINKS.discord,
    keywords: ['discord', 'community', 'chat', 'support', 'help'],
    external: true,
  },
  {
    id: 'toggle-theme',
    title: 'Switch theme',
    description: 'Toggle light and dark mode',
    action: 'toggle_theme',
    keywords: ['theme', 'dark mode', 'light mode', 'appearance', 'color'],
  },
  {
    id: 'mcp-server',
    title: 'Neon MCP server',
    description: 'Connect your coding agent to Neon',
    href: LINKS.mcpServerDocs,
    keywords: ['mcp', 'agent', 'claude', 'cursor', 'model context protocol', 'ai'],
  },
  {
    id: 'cli',
    title: 'Neon CLI',
    description: 'Manage Neon from the command line',
    href: LINKS.cliReference,
    keywords: ['cli', 'neonctl', 'command line', 'terminal', 'shell'],
  },
];

export const PALETTE_POPULAR = [
  {
    id: 'full-backend-quickstart',
    title: 'Full backend quickstart',
    href: '/docs/get-started/full-backend-quickstart',
    section: 'Docs',
  },
  {
    id: 'connect-from-any-app',
    title: 'Connect from any app',
    href: '/docs/connect/connect-from-any-app',
    section: 'Docs',
  },
  {
    id: 'ai-gateway-models',
    title: 'AI Gateway models',
    href: `${LINKS.aiGateway}#models`,
    section: 'AI Gateway',
  },
  {
    id: 'neon-mcp-server',
    title: 'Neon MCP server',
    href: LINKS.mcpServerDocs,
    section: 'Docs',
  },
  {
    id: 'changelog',
    title: 'Changelog',
    href: LINKS.changelog,
    section: 'Changelog',
  },
];
