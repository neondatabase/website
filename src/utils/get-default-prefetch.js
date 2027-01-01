// Internal pages that links don't prefetch unless the caller passes `prefetch`.
// The changelog index is linked from the docs sidebar, the header menu, and
// the footer on every page, so the default prefetch downloaded its payload on
// almost every page view (about 1M prefetches a week in December 2026) for a
// page few of those readers open.
const NO_PREFETCH_PATHS = new Set(['/docs/changelog']);

// Returns false for a no-prefetch path, otherwise undefined (Next.js default).
const getDefaultPrefetch = (href) => {
  if (typeof href !== 'string' || !href.startsWith('/')) return undefined;

  const path = href.split(/[?#]/)[0].replace(/\/+$/, '') || '/';

  return NO_PREFETCH_PATHS.has(path) ? false : undefined;
};

export default getDefaultPrefetch;
