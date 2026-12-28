// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const token = 'x'.repeat(43);
const origin = 'https://docs-preview.example.com';
const upstream = 'https://function.example.com';
const context = (action) => ({ params: Promise.resolve({ action }) });
const send = (suffix, extra) =>
  POST(
    new Request(origin, {
      method: 'POST',
      headers: {
        host: new URL(origin).host,
        origin,
        authorization: 'Thread ' + token,
        cookie: 'example=local',
        'x-vercel-forwarded-for': '192.0.2.12',
        ...extra,
      },
      body: '{}',
    }),
    context(suffix)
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
    const result = await send('send', { 'x-forwarded-for': '198.51.100.1' });
    expect(result.headers.get('cache-control')).toBe('no-store');
    expect(result.headers.get('content-type')).toBe('text/event-stream');
    expect(await result.text()).toBe('data: answer\n\n');
    const [url, request] = fetch.mock.calls[0];
    expect(url.href).toBe(upstream + '/conversations/docs/send');
    expect(request.headers).toEqual({
      Authorization: 'Thread ' + token,
      'Content-Type': 'application/json',
      'x-chat-proxy-key': 'test-only',
      'x-chat-client-ip': '192.0.2.12',
    });
    expect(request.redirect).toBe('error');
  });

  it('allows reading a snapshot without spending an answer allowance', async () => {
    expect((await send('snapshot', { 'x-vercel-forwarded-for': '' })).status).toBe(200);
    expect(fetch.mock.calls[0][0].pathname).toBe('/conversations/docs/snapshot');
  });

  it.each([
    ['feedback', { origin: 'https://elsewhere.example.com' }, 403],
    ['send', { 'x-vercel-forwarded-for': '', 'x-forwarded-for': '192.0.2.12' }, 503],
    ['events', {}, 404],
    ['share', { authorization: '' }, 401],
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
