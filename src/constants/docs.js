const DOCS_BASE_PATH = '/docs/';
// The docs front page is the bare /docs route (src/app/(docs)/docs/page.jsx), so
// its slug is empty. /docs/introduction redirects to it (next.config.js).
const DOCS_HOME_SLUG = '';
const POSTGRESQL_BASE_PATH = '/postgresql/';
const POSTGRESQL_HOME_SLUG = 'tutorial';
const CHANGELOG_BASE_PATH = `/docs/changelog/`;
const CHANGELOG_SLUG_REGEX = /\d{4}-\d{2}-\d{2}/;
// Fired on window by the table of contents after it puts a heading's hash in the URL,
// so <Tabs> opens the panel holding that heading. It's a private event instead of a
// synthetic `hashchange`, so analytics and other scripts that watch navigation never see it.
const TABS_REVEAL_HASH_TARGET_EVENT = 'neon:tabs-reveal-hash-target';

module.exports = {
  DOCS_BASE_PATH,
  DOCS_HOME_SLUG,
  POSTGRESQL_BASE_PATH,
  POSTGRESQL_HOME_SLUG,
  CHANGELOG_BASE_PATH,
  CHANGELOG_SLUG_REGEX,
  TABS_REVEAL_HASH_TARGET_EVENT,
};
