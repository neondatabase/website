// Which categories the command palette searches and offers as filters on a given page.
// Pure helpers, shared by the provider (site-wide defaults) and the docs triggers.

import { FAQS_BASE_PATH } from 'constants/faqs';
import { GUIDES_BASE_PATH } from 'constants/guides';
import { SITE_SEARCH_CATEGORIES } from 'utils/site-search-request';

export const DOCS_CATEGORIES = ['docs', 'api'];

// Docs-style sections search their own content by default; the palette's filter widens it.
const SECTION_CATEGORIES = {
  postgres: ['postgresql'],
};

// Offered as a filter only on that section's own pages.
const SECTION_ONLY_FILTERS = { guides: GUIDES_BASE_PATH, faqs: FAQS_BASE_PATH };

export const isInSection = (pathname, basePath) =>
  typeof pathname === 'string' &&
  (pathname === basePath.slice(0, -1) || pathname.startsWith(basePath));

// Category ids offered as filters on this page.
export function categoryIdsFor(pathname) {
  return SITE_SEARCH_CATEGORIES.filter(
    ({ id }) => !SECTION_ONLY_FILTERS[id] || isInSection(pathname, SECTION_ONLY_FILTERS[id])
  ).map(({ id }) => id);
}

// Today's per-section defaults for docs-style pages. Guides search everything.
export function docsDefaultCategories(pathname, docPageType = null) {
  if (isInSection(pathname, GUIDES_BASE_PATH)) return [];
  return SECTION_CATEGORIES[docPageType] ?? DOCS_CATEGORIES;
}

// The contract passes category ids; the palette's filter needs { id, label }.
// Objects pass through, unknown ids are dropped, and the site's order is kept.
export function toCategoryOptions(categories) {
  if (!Array.isArray(categories)) return SITE_SEARCH_CATEGORIES;
  const ids = new Set(
    categories.map((category) => (typeof category === 'string' ? category : category?.id))
  );
  return SITE_SEARCH_CATEGORIES.filter(({ id }) => ids.has(id));
}

// The first path segment, for analytics: 'home', 'docs', 'guides', 'blog', 'pricing', ...
export function pageSection(pathname) {
  if (typeof pathname !== 'string') return 'unknown';
  const [first] = pathname.split('/').filter(Boolean);
  return first ?? 'home';
}
