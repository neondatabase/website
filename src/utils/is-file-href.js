// True for an internal link to a file rather than a page: /postgresqltutorial/dvdrental.zip,
// /api_spec/release/v2.json, /docs/introduction/plans.md. A Next.js <Link> to a
// file prefetches it as a route (an RSC request), which 404s, so these render as
// a plain <a> instead. Neon's page URLs never end in a file extension.
const FILE_EXTENSION =
  /\.(?:zip|gz|tgz|tar|pdf|csv|tsv|json|xml|txt|md|ya?ml|sql|png|jpe?g|gif|svg|webp|avif|ico|mp4|webm|mov)$/i;

const isFileHref = (href) => {
  if (typeof href !== 'string' || !href.startsWith('/')) return false;

  const path = href.split(/[?#]/)[0];

  return FILE_EXTENSION.test(path);
};

export default isFileHref;
