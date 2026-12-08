// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from './route';

const RAW_BASE = 'https://raw.githubusercontent.com/neondatabase/examples/main/registry/';

const index = {
  templates: [
    {
      id: 'upload-alt-text',
      title: 'Alt text for uploaded images',
      description: 'Writes alt text for uploaded images.',
      path: 'upload-alt-text/template.json',
      categories: ['first-party'],
    },
    {
      id: 'external',
      title: 'External template',
      description: 'Lives in its own repo.',
      path: 'template.json',
      source: { github: { owner: 'acme', repo: 'functions' } },
      categories: ['community'],
    },
  ],
};

const templateJson = { id: 'upload-alt-text', features: ['object-storage'] };

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const githubServes = (files) =>
  fetch.mockImplementation(async (url) => {
    const path = String(url).replace(RAW_BASE, '');
    return path in files ? files[path]() : new Response('Not found', { status: 404 });
  });

const get = (path) =>
  GET(new Request(`https://neon.com/functions/registry/${path}`), {
    params: Promise.resolve({ path: path.split('/') }),
  });

describe('Function Registry files', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('serves a template.json the index lists, with CORS', async () => {
    githubServes({
      'registry.json': () => jsonResponse(index),
      'upload-alt-text/template.json': () => jsonResponse(templateJson),
    });

    const response = await get('upload-alt-text/template.json');

    expect(response.status).toBe(200);
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    expect(await response.json()).toEqual(templateJson);
  });

  it.each(['unlisted/template.json', 'template.json', 'upload-alt-text/README.md'])(
    'answers 404 for %s, which the index does not list as an index-relative template.json',
    async (path) => {
      githubServes({ 'registry.json': () => jsonResponse(index) });

      expect((await get(path)).status).toBe(404);
      expect(fetch).not.toHaveBeenCalledWith(`${RAW_BASE}${path}`, expect.anything());
    }
  );

  it('rejects path traversal without contacting GitHub', async () => {
    const response = await GET(new Request('https://neon.com/functions/registry/x'), {
      params: Promise.resolve({ path: ['..', 'secrets', 'template.json'] }),
    });

    expect(response.status).toBe(404);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('answers an uncached 502 when the index is unreachable', async () => {
    githubServes({ 'registry.json': () => new Response('Unavailable', { status: 503 }) });

    const response = await get('upload-alt-text/template.json');

    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('still serves the catalog', async () => {
    githubServes({ 'registry.json': () => jsonResponse(index) });

    const response = await get('registry.json');

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(index);
  });
});
