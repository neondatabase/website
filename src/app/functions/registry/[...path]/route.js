import {
  REGISTRY_PUBLIC_PATHS,
  getRegistryTemplateFilePaths,
  registryFetchInit,
  registrySourceUrl,
  resolveRegistryPath,
  resolveRegistryTemplateFilePath,
} from 'utils/function-registry';

// Next only accepts a literal here. Cache the catalog, schemas, and template files for an hour.
export const revalidate = 3600;
export const fetchCache = 'force-cache';
// A template added after the build is served on its first request.
export const dynamicParams = true;

export async function generateStaticParams() {
  const templatePaths = await getRegistryTemplateFilePaths().catch(() => []);
  return [...REGISTRY_PUBLIC_PATHS, ...templatePaths].map((path) => ({ path: path.split('/') }));
}

const notFound = () =>
  new Response('Not found\n', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': `public, s-maxage=${revalidate}`,
    },
  });

// 502s must not be cached.
const unavailable = () =>
  new Response('The Function Registry is temporarily unavailable.\n', {
    status: 502,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    },
  });

export async function GET(_request, { params }) {
  const { path: segments } = await params;
  const catalogFile = resolveRegistryPath(segments);
  let resolved;
  try {
    resolved = catalogFile ?? (await resolveRegistryTemplateFilePath(segments));
  } catch {
    return unavailable();
  }
  if (!resolved) return notFound();

  try {
    const response = await fetch(registrySourceUrl(resolved.path), registryFetchInit());
    // A template file the index lists but GitHub doesn't have is missing, not an outage.
    if (response.status === 404 && !catalogFile) return notFound();
    if (!response.ok) return unavailable();
    const text = await response.text();
    const isJson = resolved.contentType.startsWith('application/json');
    if (isJson) JSON.parse(text); // reject non-JSON before serving
    return new Response(text, {
      headers: {
        'Content-Type': resolved.contentType,
        'Access-Control-Allow-Origin': '*',
        'Cache-Control': `public, s-maxage=${revalidate}, stale-while-revalidate=86400`,
        // Like the site's other .md files: the template page is the one to index.
        ...(!isJson && { 'Content-Disposition': 'inline', 'X-Robots-Tag': 'noindex' }),
      },
    });
  } catch {
    return unavailable();
  }
}
