// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from './route';

const thread = '03608d77-2b42-4426-bc60-25dd03e59abe';
const snapshot = 'snapshot_676cf1f5-1bec-41e4-902e-3cbd55c3753c';
const token = 'x'.repeat(43);
const origin = 'https://docs-preview.example.com';
const upstream = 'https://function.example.com';
const context = (path) => ({ params: Promise.resolve({ path: path.split('/') }) });
const send = (suffix, extra) =>
  POST(
    new Request(origin, {
      method: 'POST',
      headers: {
        host: new URL(origin).host,
        origin,
        authorization: 'Bearer ' + token,
        cookie: 'example=local',
        'x-vercel-forwarded-for': '192.0.2.12',
        ...extra,
      },
      body: '{}',
    }),
    context(thread + '/new/' + suffix)
  );

describe('Docs chat proxy', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_NEON_DOCS_CHAT', 'true');
    vi.stubEnv('VERCEL', '1');
    vi.stubEnv('NEON_DOCS_CHAT_PROXY_SECRET', 'test-only');
    vi.stubEnv('NEON_DOCS_CHAT_FUNCTION_ORIGIN', upstream);
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response('data: answer\n\n', { headers: { 'content-type': 'text/event-stream' } })
        )
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('forwards an answer stream with the thread credential and the edge-provided address', async () => {
    const result = await send('v1/chat/completions', { 'x-forwarded-for': '198.51.100.1' });
    expect(result.headers.get('cache-control')).toBe('no-store');
    expect(result.headers.get('content-type')).toBe('text/event-stream');
    expect(await result.text()).toBe('data: answer\n\n');
    const [url, request] = fetch.mock.calls[0];
    expect(url.href).toBe(
      upstream + '/conversations/docs/widget/' + thread + '/new/v1/chat/completions'
    );
    expect(request.headers).toEqual({
      Authorization: 'Thread ' + token,
      'Content-Type': 'application/json',
      'x-chat-proxy-key': 'test-only',
      'x-chat-client-ip': '192.0.2.12',
    });
    expect(request.redirect).toBe('error');
  });

  it('reads a snapshot', async () => {
    const path = thread + '/' + snapshot + '/conversations/' + snapshot;
    const result = await GET(
      new Request(origin, { headers: { authorization: 'Bearer ' + token } }),
      context(path)
    );
    expect(result.status).toBe(200);
    expect(fetch.mock.calls[0][0].pathname).toBe('/conversations/docs/widget/' + path);
  });

  it.each([
    ['feedback', { origin: 'https://elsewhere.example.com' }, 403],
    ['feedback', { 'x-vercel-forwarded-for': '', 'x-forwarded-for': '192.0.2.12' }, 503],
    ['events', {}, 404],
    ['conversations', { authorization: '' }, 401],
  ])('rejects unsupported requests before calling the Function', async (path, headers, status) => {
    expect((await send(path, headers)).status).toBe(status);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('disables the route with the widget flag', async () => {
    vi.stubEnv('NEXT_PUBLIC_NEON_DOCS_CHAT', 'false');
    expect((await send('conversations', {})).status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });
});
