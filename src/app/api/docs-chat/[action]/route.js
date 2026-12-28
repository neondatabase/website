import { isIP } from 'node:net';

const actions = new Set(['send', 'stop', 'share', 'snapshot', 'feedback', 'snapshot-feedback']);

export async function POST(request, { params }) {
  if (process.env.NEXT_PUBLIC_NEON_DOCS_CHAT !== 'true') return new Response(null, { status: 404 });
  const { action } = await params;
  if (!actions.has(action)) return new Response(null, { status: 404 });
  // Next can normalize the internal listener to localhost in development. The Host
  // header is the public authority the browser used (including its preview port).
  const protocol =
    process.env.NODE_ENV === 'development' ? new URL(request.url).protocol : 'https:';
  const originHeader = request.headers.get('origin');
  if (originHeader !== `${protocol}//${request.headers.get('host')}`)
    return new Response(null, { status: 403 });

  const secret = process.env.NEON_DOCS_CHAT_PROXY_SECRET;
  const origin = process.env.NEON_DOCS_CHAT_FUNCTION_ORIGIN;
  if (!secret || !origin) return new Response(null, { status: 503 });
  // Vercel overwrites this header at its edge. Never accept client-provided X-Forwarded-For.
  const ip =
    process.env.VERCEL === '1'
      ? request.headers.get('x-vercel-forwarded-for')
      : process.env.NODE_ENV === 'development'
        ? '127.0.0.1'
        : null;
  if (action === 'send' && !isIP(ip ?? '')) return new Response(null, { status: 503 });
  const token = /^Thread ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') ?? '');
  if (!token) return new Response(null, { status: 401 });
  const headers = {
    Authorization: `Thread ${token[1]}`,
    'Content-Type': 'application/json',
    'x-chat-proxy-key': secret,
    ...(ip && { 'x-chat-client-ip': ip }),
  };
  try {
    const upstream = await fetch(new URL(`/conversations/docs/${action}`, origin), {
      method: request.method,
      headers,
      signal: request.signal,
      redirect: 'error',
      cache: 'no-store',
      body: request.body,
      duplex: 'half',
    });
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
