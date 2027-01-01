import fs from 'fs';
import path from 'path';

import yaml from 'js-yaml';
import { describe, expect, it } from 'vitest';

import LINKS from 'constants/links';
import MENUS from 'constants/menus';

import { PALETTE_ACTIONS, PALETTE_POPULAR, PALETTE_PRODUCTS } from './palette-items';

const ROOT = process.cwd();
const navigation = yaml.load(
  fs.readFileSync(path.join(ROOT, 'content/docs/navigation.yaml'), 'utf8')
);

function collectSlugs(node, slugs = new Set()) {
  if (Array.isArray(node)) {
    node.forEach((child) => collectSlugs(child, slugs));
  } else if (node && typeof node === 'object') {
    if (typeof node.slug === 'string') slugs.add(node.slug);
    Object.values(node).forEach((value) => collectSlugs(value, slugs));
  }
  return slugs;
}

const DOCS_SLUGS = collectSlugs(navigation);

// Static App Router routes: every page.jsx under src/app, minus route groups like (docs).
function collectRoutes(dir, segments = [], routes = new Set()) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const isGroup = entry.name.startsWith('(') && entry.name.endsWith(')');
      collectRoutes(
        path.join(dir, entry.name),
        isGroup ? segments : [...segments, entry.name],
        routes
      );
    } else if (/^page\.(jsx?|tsx?)$/.test(entry.name)) {
      routes.add(`/${segments.join('/')}`);
    }
  }
  return routes;
}

const APP_ROUTES = collectRoutes(path.join(ROOT, 'src/app'));

const pathOf = (href) => href.split(/[?#]/)[0];

function expectRealHref(href) {
  expect(typeof href).toBe('string');
  if (/^https?:\/\//.test(href)) {
    expect(href.startsWith('https://')).toBe(true);
    return;
  }
  const route = pathOf(href);
  if (route.startsWith('/docs/')) {
    expect(DOCS_SLUGS, `${href} is not a navigation.yaml slug`).toContain(
      route.slice('/docs/'.length)
    );
  } else {
    expect(APP_ROUTES, `${href} is not an app route`).toContain(route);
  }
}

const allHrefs = [
  ...PALETTE_PRODUCTS.flatMap(({ href, docsHref }) => [href, docsHref].filter(Boolean)),
  ...PALETTE_ACTIONS.filter(({ href }) => href).map(({ href }) => href),
  ...PALETTE_POPULAR.map(({ href }) => href),
];

describe('palette hrefs', () => {
  it.each(allHrefs)('%s exists', (href) => {
    expectRealHref(href);
  });

  it('checks docs and marketing hrefs against real slugs and routes', () => {
    expect(DOCS_SLUGS.has('connect/connect-from-any-app')).toBe(true);
    expect(APP_ROUTES.has('/ai-gateway')).toBe(true);
    expect(() => expectRealHref('/docs/not-a-real-page')).toThrow();
    expect(() => expectRealHref('/not-a-real-route')).toThrow();
  });
});

describe('PALETTE_PRODUCTS', () => {
  it('lists the core primitives, Data API, Branching and Lakebase Search', () => {
    expect(PALETTE_PRODUCTS.map(({ id }) => id)).toEqual([
      'lakebase',
      'object-storage',
      'functions',
      'realtime',
      'auth',
      'ai-gateway',
      'data-api',
      'branching',
      'lakebase-search',
    ]);
  });

  it('takes every menu product from the header menu, with its link and description', () => {
    const product = MENUS.header.find(({ text }) => text === 'Product');
    const menuItems = product.sections.flatMap(({ items }) => items);
    const coreItems = product.sections.find(({ title }) => title === 'Core Primitives').items;

    for (const item of coreItems) {
      expect(PALETTE_PRODUCTS).toContainEqual(
        expect.objectContaining({ title: item.title, href: item.to, description: item.description })
      );
    }
    const offMenu = ['data-api', 'lakebase-search'];
    for (const palette of PALETTE_PRODUCTS.filter(({ id }) => !offMenu.includes(id))) {
      const menuItem = menuItems.find(({ to }) => to === palette.href);
      expect(menuItem, palette.id).toBeDefined();
      expect(palette.description).toBe(menuItem.description);
    }
  });

  it('links landing pages first, with a docs link where both exist', () => {
    const byId = Object.fromEntries(PALETTE_PRODUCTS.map((item) => [item.id, item]));
    expect(byId['ai-gateway']).toMatchObject({
      href: LINKS.aiGateway,
      docsHref: LINKS.aiGatewayOverview,
    });
    expect(byId.auth).toMatchObject({ href: '/auth', docsHref: '/docs/auth/overview' });
    expect(byId.lakebase).toMatchObject({ href: '/lakebase', docsHref: '/docs/postgres/overview' });
    expect(byId.realtime).toMatchObject({ href: '/realtime', docsHref: '/docs/realtime/overview' });
    // Docs-only products have no second link.
    for (const id of ['branching', 'data-api', 'lakebase-search']) {
      expect(byId[id].href.startsWith('/docs/'), id).toBe(true);
      expect(byId[id].docsHref, id).toBeUndefined();
    }
    expect(byId['lakebase-search'].title).toBe('Lakebase Search');
  });

  it('uses the docs nav Products lane entry points', () => {
    const lane = navigation.find(({ nav }) => nav === 'Products');
    const laneHrefs = lane.subnav.map(({ slug }) => `/docs/${slug}`);
    const productDocs = PALETTE_PRODUCTS.map(({ href, docsHref }) => docsHref || href);
    for (const href of laneHrefs) {
      expect(productDocs, href).toContain(href);
    }
  });

  it('has the contract shape and unique ids', () => {
    expect(new Set(PALETTE_PRODUCTS.map(({ id }) => id)).size).toBe(PALETTE_PRODUCTS.length);
    for (const item of PALETTE_PRODUCTS) {
      expect(typeof item.title).toBe('string');
      expect(typeof item.description).toBe('string');
      expect(Array.isArray(item.keywords)).toBe(true);
    }
  });
});

describe('PALETTE_ACTIONS', () => {
  it('lists the quick actions, links only besides Ask AI and the theme switch', () => {
    expect(PALETTE_ACTIONS.map(({ id }) => id)).toEqual([
      'signup',
      'console',
      'connection-string',
      'pricing',
      'contact-sales',
      'ask-ai',
      'status',
      'discord',
      'toggle-theme',
      'mcp-server',
      'cli',
    ]);
    for (const item of PALETTE_ACTIONS) {
      expect(Boolean(item.href) !== Boolean(item.action), item.id).toBe(true);
      expect(Array.isArray(item.keywords)).toBe(true);
      if (item.action) expect(['ask_ai', 'toggle_theme']).toContain(item.action);
      // Absolute URLs leave the site and are marked so the UI can say so.
      if (item.href) expect(Boolean(item.external), item.id).toBe(/^https:\/\//.test(item.href));
    }
    expect(PALETTE_ACTIONS.find(({ id }) => id === 'signup').href).toBe(LINKS.signup);
    expect(PALETTE_ACTIONS.find(({ id }) => id === 'connection-string').href).toBe(
      '/docs/connect/connect-from-any-app'
    );
  });
});

describe('PALETTE_POPULAR', () => {
  it('lists the hand-picked popular pages with a section each', () => {
    expect(PALETTE_POPULAR.map(({ id }) => id)).toEqual([
      'full-backend-quickstart',
      'connect-from-any-app',
      'ai-gateway-models',
      'neon-mcp-server',
      'changelog',
    ]);
    for (const item of PALETTE_POPULAR) {
      expect(typeof item.title).toBe('string');
      expect(typeof item.section).toBe('string');
    }
  });
});
