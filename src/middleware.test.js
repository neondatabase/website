import { describe, it, expect, vi, beforeEach, beforeAll, afterEach } from 'vitest';

// Mock the modules - must be at the top before imports
vi.mock('next/server', () => ({
  NextResponse: class MockNextResponse extends Response {
    constructor(body, init) {
      super(body, init);
      this.type = 'response';
    }

    static next() {
      return { type: 'next', status: 200, headers: new Headers({ 'x-middleware-next': '1' }) };
    }

    static redirect(url, status = 307) {
      return { type: 'redirect', url, status, headers: new Headers({ location: url.href }) };
    }

    static rewrite(url) {
      return {
        type: 'rewrite',
        status: 200,
        headers: new Headers({ 'x-middleware-rewrite': url.href }),
      };
    }
  },
}));

vi.mock('app/actions', () => ({
  checkCookie: vi.fn(() => Promise.resolve(false)),
  getReferer: vi.fn(() => Promise.resolve('')),
}));

// Mock fetch globally — default returns a safe no-op response so
// the LLM beacon never throws or consumes
// the targeted mockResolvedValueOnce set up by individual tests.
global.fetch = vi.fn(() => Promise.resolve({ ok: true, status: 200 }));

// Ensure SITE_URL is defined so the error-fallback redirect doesn't throw
process.env.NEXT_PUBLIC_DEFAULT_SITE_URL = 'https://neon.com';

// Now import middleware after all mocks are set up
let middleware;
let middlewareConfig;

describe('Middleware - AI Agent Integration Tests', () => {
  beforeAll(async () => {
    const middlewareModule = await import('./proxy.js');
    middleware = middlewareModule.proxy;
    middlewareConfig = middlewareModule.config;
  });
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const createMockRequest = (pathname, userAgent = '', accept = '') => ({
    nextUrl: {
      pathname,
      origin: 'https://neon.com',
      href: `https://neon.com${pathname}`,
    },
    url: `https://neon.com${pathname}`,
    headers: new Map([
      ['user-agent', userAgent],
      ['accept', accept],
    ]),
  });

  // A person opening a page in a browser tab. Real browsers send these Fetch
  // Metadata headers on every navigation; requests without them are counted
  // as non-browser reads.
  const createBrowserRequest = (pathname, userAgent, accept) => {
    const req = createMockRequest(pathname, userAgent, accept);
    req.headers.set('sec-fetch-mode', 'navigate');
    req.headers.set('sec-fetch-dest', 'document');
    return req;
  };

  it('matches every generated marketing page for content negotiation', async () => {
    const { GENERATED_PAGE_MARKDOWN_PATHS } = await import('./constants/content');
    expect(middlewareConfig.matcher).toEqual(
      expect.arrayContaining(Object.keys(GENERATED_PAGE_MARKDOWN_PATHS).map((route) => `/${route}`))
    );
  });

  // Helper to mock a successful markdown fetch.
  // The markdown fetch fires first, then trackLLMPageview fires after
  // (on the success early-return path), so mocks must be in that order.
  const mockMarkdownFetch = (content = '# Test Markdown') => {
    global.fetch
      .mockResolvedValueOnce({
        ok: true,
        text: () => Promise.resolve(content),
      }) // markdown fetch (first call)
      .mockResolvedValueOnce({ ok: true }); // analytics (trackLLMPageview, second call)
  };

  // Route fetches by URL instead of by call order, so tests don't depend on the
  // exact sequence of markdown fetch / analytics / redirect probe. `md` is the
  // response for the /md/... static fetch; `probe` is the response for the HTML
  // sibling redirect probe. Analytics (/t.js) always resolves ok.
  const mockFetchByUrl = ({ md, probe }) => {
    global.fetch.mockImplementation((url, opts) => {
      if (url === 'https://neonapi.io/t.js') return Promise.resolve({ ok: true });
      if (opts?.redirect === 'manual') return Promise.resolve(probe);
      return Promise.resolve(md);
    });
  };

  describe('Content routes - AI Agents should get markdown', () => {
    const testCases = [
      { name: 'Docs with a dot in the slug', path: '/docs/auth/migrate/from-auth-v0.1' },
      { name: 'PostgreSQL', path: '/postgresql/tutorial' },
      { name: 'Guides', path: '/guides/neon-sst' },
      { name: 'Branching', path: '/branching/introduction' },
      { name: 'Programs', path: '/programs/agents' },
      { name: 'Use Cases', path: '/use-cases/ai-agents' },
      { name: 'Use Cases full-stack apps', path: '/use-cases/full-stack-apps' },
      { name: 'Use Cases branching workflows', path: '/use-cases/branching-workflows' },
      { name: 'Use Cases bursty workloads', path: '/use-cases/bursty-workloads' },
      { name: 'Use Cases large databases', path: '/use-cases/large-databases' },
      { name: 'Pricing', path: '/pricing' },
      { name: 'Functions', path: '/functions' },
      { name: 'AI Gateway', path: '/ai-gateway' },
      { name: 'Object Storage', path: '/object-storage' },
      { name: 'Auth', path: '/auth' },
      { name: 'Lakebase', path: '/lakebase' },
      { name: 'Case studies', path: '/case-studies' },
      { name: 'FAQs', path: '/faqs/connect-application-using-connection-string' },
    ];

    testCases.forEach(({ name, path }) => {
      it(`should serve markdown for ${name} (${path}) with AI User-Agent`, async () => {
        const req = createMockRequest(path, 'Claude/1.0', '*/*');
        mockMarkdownFetch(`# ${name} Content`);

        const response = await middleware(req);

        expect(global.fetch).toHaveBeenCalled();
        expect(response).toBeInstanceOf(Response);
        const text = await response.text();
        expect(text).toContain(`# ${name} Content`);
        expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
        expect(response.headers.get('X-Content-Source')).toBe('markdown');
      });

      it(`should serve markdown for ${name} (${path}) with Accept: text/plain`, async () => {
        const req = createMockRequest(path, 'Mozilla/5.0', 'text/plain');
        mockMarkdownFetch(`# ${name} Content`);

        const response = await middleware(req);

        expect(global.fetch).toHaveBeenCalled();
        expect(response).toBeInstanceOf(Response);
        const text = await response.text();
        expect(text).toContain(`# ${name} Content`);
      });

      it(`should NOT serve markdown for ${name} (${path}) with AI User-Agent that accepts HTML, but count the read`, async () => {
        const req = createMockRequest(
          path,
          'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
          'text/html,application/xhtml+xml,*/*;q=0.8'
        );

        const response = await middleware(req);

        // HTML is served (no markdown fetch); the only fetch is the agent beacon.
        expect(response.type).toBe('next');
        expect(global.fetch).toHaveBeenCalledTimes(1);
        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toBe('https://neonapi.io/t.js');
        expect(options.headers['User-Agent']).toMatch(/^LLMAGENT: .*ChatGPT-User/);
        expect(JSON.parse(options.body).data.llm_agent).toBe(true);
      });

      it(`should NOT serve markdown for ${name} (${path}) with regular browser request`, async () => {
        const req = createBrowserRequest(
          path,
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          'text/html'
        );

        const response = await middleware(req);

        expect(global.fetch).not.toHaveBeenCalled();
        expect(response.type).toBe('next');
        expect(response.headers.get('Vary')).toBe('Accept, User-Agent');
      });
    });
  });

  describe('Bare /docs root', () => {
    it('serves llms.txt markdown for AI User-Agent', async () => {
      const req = createMockRequest('/docs', 'Claude/1.0', '*/*');
      mockMarkdownFetch('# Neon Postgres');

      const response = await middleware(req);

      expect(global.fetch).toHaveBeenCalledWith('https://neon.com/docs/llms.txt', {
        headers: { Purpose: 'prefetch' },
      });
      const text = await response.text();
      expect(text).toContain('# Neon Postgres');
      expect(response.headers.get('X-Content-Source')).toBe('markdown');
    });

    it('serves llms.txt markdown for Accept: text/markdown', async () => {
      const req = createMockRequest('/docs', 'Mozilla/5.0', 'text/markdown');
      mockMarkdownFetch('# Neon Postgres');

      const response = await middleware(req);

      expect(global.fetch).toHaveBeenCalledWith('https://neon.com/docs/llms.txt', {
        headers: { Purpose: 'prefetch' },
      });
      const text = await response.text();
      expect(text).toContain('# Neon Postgres');
    });

    it('passes browsers through to the /docs front page without redirecting', async () => {
      const req = createBrowserRequest(
        '/docs',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'text/html'
      );

      const response = await middleware(req);

      expect(response.type).toBe('next');
      expect(response.headers.get('location')).toBeNull();
      expect(response.headers.get('X-LLMs-Txt')).toBe('/docs/llms.txt');
      expect(response.headers.get('Vary')).toBe('Accept, User-Agent');
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });

  describe('Excluded routes - no index markdown available, return HTML', () => {
    const excludedCases = [
      { name: 'Index /guides', path: '/guides', reason: 'index page without markdown' },
      { name: 'Index /branching', path: '/branching', reason: 'index page without markdown' },
      { name: 'Index /faqs', path: '/faqs', reason: 'index page without markdown' },
      { name: 'RSS file', path: '/guides/rss.xml', reason: 'RSS file' },
    ];

    excludedCases.forEach(({ name, path, reason }) => {
      it(`should return HTML for ${name} (${path}) even with AI User-Agent - ${reason}`, async () => {
        const req = createMockRequest(path, 'Claude/1.0', '*/*');

        const response = await middleware(req);

        // Analytics fetch fires (trackLLMPageview), but no markdown fetch
        const markdownFetchCalls = global.fetch.mock.calls.filter(
          ([url]) => url !== 'https://neonapi.io/t.js'
        );
        expect(markdownFetchCalls).toHaveLength(0);
        expect(response.type).toBe('next');
      });

      it(`should return HTML for ${name} (${path}) with Accept: text/plain - ${reason}`, async () => {
        const req = createMockRequest(path, 'Mozilla/5.0', 'text/plain');

        const response = await middleware(req);

        const markdownFetchCalls = global.fetch.mock.calls.filter(
          ([url]) => url !== 'https://neonapi.io/t.js'
        );
        expect(markdownFetchCalls).toHaveLength(0);
        expect(response.type).toBe('next');
      });
    });
  });

  describe('Static files and guide author pages', () => {
    it.each(['/docs/get-started/sql_editor.png', '/docs/get-started/sql_editor%2Epng', '/docs/og'])(
      'passes %s through for agents without fetching Markdown or tracking a pageview',
      async (pathname) => {
        const response = await middleware(createMockRequest(pathname, 'ClaudeBot/1.0', '*/*'));

        expect(response.type).toBe('next');
        expect(global.fetch).not.toHaveBeenCalled();
      }
    );

    it('passes a guide author page through as HTML and counts the agent read once', async () => {
      const response = await middleware(
        createMockRequest('/guides/authors/dhanush-reddy', 'ClaudeBot/1.0', '*/*')
      );

      expect(response.type).toBe('next');
      const urls = global.fetch.mock.calls.map(([url]) => url);
      expect(urls).toEqual(['https://neonapi.io/t.js']);
      expect(JSON.parse(global.fetch.mock.calls[0][1].body).data.llm_agent).toBe(true);
    });

    it.each([
      '/docs/guides/n8n-ai-gateway/chat-with-pdfs.json',
      '/guides/examples/workflow%2Ejson',
    ])('passes %s through for JSON clients', async (pathname) => {
      const response = await middleware(
        createMockRequest(pathname, 'Mozilla/5.0', 'application/json')
      );

      expect(response.type).toBe('next');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each(['.md', '%2Emd'])(
      'serves a Markdown 404 for an author URL ending in %s',
      async (suffix) => {
        const req = createMockRequest(
          `/guides/authors/dhanush-reddy${suffix}`,
          'ClaudeBot/1.0',
          '*/*'
        );
        mockFetchByUrl({ md: { ok: false, status: 404 }, probe: { status: 200 } });

        const response = await middleware(req);

        expect(response.status).toBe(404);
        expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      }
    );
  });

  describe('Error handling', () => {
    it('should return agent-friendly 404 markdown when markdown fetch returns 404', async () => {
      const req = createMockRequest('/docs/non-existent', 'Claude/1.0', '*/*');

      // Non-.md path: markdown 404, no redirect probe (bare moved paths are
      // handled by next.config before middleware).
      mockFetchByUrl({ md: { ok: false, status: 404 } });

      const response = await middleware(req);

      expect(global.fetch).toHaveBeenCalled();
      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(404);
      expect(response.headers.get('X-Content-Source')).toBe('agent-404');
      const text = await response.text();
      expect(text).toContain('/docs/non-existent');
      expect(text).toContain('/docs/llms.txt');
      expect(text).toContain('/docs/cli.md');
    });

    it('should use shorter cache TTL for agent 404 responses', async () => {
      const req = createMockRequest('/docs/non-existent', 'Claude/1.0', '*/*');

      // Non-.md path: no redirect probe (bare moved paths are handled by
      // next.config before middleware).
      mockFetchByUrl({ md: { ok: false, status: 404 } });

      const response = await middleware(req);

      expect(response.status).toBe(404);
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=60, s-maxage=300');
    });

    it('should track an agent .md request only once when the backend errors (5xx)', async () => {
      const req = createMockRequest('/docs/cli/login.md', 'Claude/1.0', '*/*');

      // Markdown backend returns 500: the agent branch tracks once and falls
      // through to the .md content branch, which must NOT track again.
      mockFetchByUrl({ md: { ok: false, status: 500 } });

      await middleware(req);

      const analyticsCalls = global.fetch.mock.calls.filter(
        ([url]) => url === 'https://neonapi.io/t.js'
      );
      expect(analyticsCalls).toHaveLength(1);
    });

    it('should redirect agents to the target .md when a moved page 404s', async () => {
      const req = createMockRequest('/docs/cli/auth.md', 'Claude/1.0', '*/*');

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 308, headers: new Headers({ location: '/docs/cli/login' }) },
      });

      const response = await middleware(req);

      expect(response.type).toBe('redirect');
      expect(response.url.toString()).toBe('https://neon.com/docs/cli/login.md');
      // Preserve the existing short redirect cache policy.
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=60, s-maxage=300');
      // The agent hit is still tracked before the redirect returns.
      expect(global.fetch).toHaveBeenCalledWith(
        'https://neonapi.io/t.js',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('should not redirect when the moved page targets an off-origin URL', async () => {
      const req = createMockRequest('/docs/legacy.md', 'Claude/1.0', '*/*');

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: {
          ok: false,
          status: 308,
          headers: new Headers({ location: 'https://example.com/somewhere' }),
        },
      });

      const response = await middleware(req);

      // Off-origin has no .md equivalent, so fall through to the agent 404.
      expect(response.status).toBe(404);
      expect(response.headers.get('X-Content-Source')).toBe('agent-404');
    });

    it('should not mirror a temporary (307) redirect as a permanent .md redirect', async () => {
      const req = createMockRequest('/docs/temporary.md', 'Claude/1.0', '*/*');

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 307, headers: new Headers({ location: '/docs/elsewhere' }) },
      });

      const response = await middleware(req);

      // Temporary redirects must not become a hard-cached 308, so fall through.
      expect(response.status).toBe(404);
      expect(response.headers.get('X-Content-Source')).toBe('agent-404');
    });

    it('should mirror a permanent 301 redirect (not just 308)', async () => {
      const req = createMockRequest('/docs/cli/auth.md', 'Claude/1.0', '*/*');

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 301, headers: new Headers({ location: '/docs/cli/login' }) },
      });

      const response = await middleware(req);

      expect(response.type).toBe('redirect');
      expect(response.url.toString()).toBe('https://neon.com/docs/cli/login.md');
    });

    it('should not redirect when the moved page targets the site root', async () => {
      const req = createMockRequest('/docs/legacy.md', 'Claude/1.0', '*/*');

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 308, headers: new Headers({ location: '/' }) },
      });

      const response = await middleware(req);

      // Root has no .md equivalent, so fall through to the agent 404.
      expect(response.status).toBe(404);
      expect(response.headers.get('X-Content-Source')).toBe('agent-404');
    });

    it('should fallback to next() when markdown fetch throws error', async () => {
      const req = createMockRequest('/docs/introduction', 'Claude/1.0', '*/*');
      const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

      global.fetch
        .mockRejectedValueOnce(new Error('Network error')) // markdown fetch throws
        .mockResolvedValueOnce({ ok: true }); // analytics (still fires after catch)

      const response = await middleware(req);
      spy.mockRestore();

      expect(global.fetch).toHaveBeenCalled();
      expect(response.type).toBe('next');
    });
  });

  // Direct .md URL requests (any UA). .md is agent-shaped traffic, so these are
  // served as markdown and tracked as LLM pageviews regardless of User-Agent.
  describe('Direct .md URL handling', () => {
    it.each([
      ['/functions.md', 'https://neon.com/md/functions.md'],
      ['/ai-gateway.md', 'https://neon.com/md/ai-gateway.md'],
      ['/object-storage.md', 'https://neon.com/md/object-storage.md'],
      ['/lakebase.md', 'https://neon.com/md/lakebase.md'],
    ])('should serve the generated marketing page for %s', async (pathname, markdownUrl) => {
      const req = createMockRequest(pathname, 'Mozilla/5.0', 'text/html');

      mockFetchByUrl({
        md: { ok: true, text: () => Promise.resolve('# Generated marketing page') },
      });

      const response = await middleware(req);

      expect(global.fetch).toHaveBeenCalledWith(markdownUrl, { headers: { Purpose: 'prefetch' } });
      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex');
      expect(await response.text()).toContain('# Generated marketing page');
    });

    it('should serve markdown directly for existing .md URLs', async () => {
      const req = createMockRequest(
        '/docs/introduction/existing-doc.md',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'text/html'
      );

      mockFetchByUrl({
        md: { ok: true, text: () => Promise.resolve('# Existing doc') },
      });

      const response = await middleware(req);

      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(response.headers.get('X-Content-Source')).toBe('markdown');
      expect(await response.text()).toContain('# Existing doc');
      // .md requests are treated as agent traffic, so a pageview is tracked.
      expect(global.fetch).toHaveBeenCalledWith(
        'https://neonapi.io/t.js',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('should return markdown 404 page for .md URLs that do not exist', async () => {
      const req = createMockRequest(
        '/docs/introduction/foobar.md',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'text/html'
      );

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 404, headers: new Headers() }, // no location → no redirect
      });

      const response = await middleware(req);

      expect(response).toBeInstanceOf(Response);
      expect(response.status).toBe(404);
      expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(response.headers.get('X-Content-Source')).toBe('md-404');
      expect(await response.text()).toContain('/docs/introduction/foobar.md');
      // .md 404s are also tracked as agent traffic.
      expect(global.fetch).toHaveBeenCalledWith(
        'https://neonapi.io/t.js',
        expect.objectContaining({ method: 'POST' })
      );
    });

    it('should redirect to the target .md when a moved .md page 404s', async () => {
      const req = createMockRequest(
        '/docs/cli/auth.md',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'text/html'
      );

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 308, headers: new Headers({ location: '/docs/cli/login' }) },
      });

      const response = await middleware(req);

      // Probe fired against the HTML sibling with a neutral (non-agent) UA.
      expect(global.fetch).toHaveBeenCalledWith('https://neon.com/docs/cli/auth', {
        headers: {
          Purpose: 'prefetch',
          Accept: 'text/html',
          'User-Agent': 'neon-md-redirect-probe',
        },
        redirect: 'manual',
      });
      expect(response.type).toBe('redirect');
      expect(response.url.toString()).toBe('https://neon.com/docs/cli/login.md');
    });

    it('should append .md to a collapsing subpath redirect target', async () => {
      // e.g. next.config: /docs/use-cases/:path* → /use-cases
      const req = createMockRequest(
        '/docs/use-cases/ai-agents.md',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'text/html'
      );

      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { ok: false, status: 308, headers: new Headers({ location: '/use-cases' }) },
      });

      const response = await middleware(req);

      expect(response.type).toBe('redirect');
      expect(response.url.toString()).toBe('https://neon.com/use-cases.md');
    });

    it('should pass through static .md files under docs/ai/ without rewriting', async () => {
      const req = createMockRequest(
        '/docs/ai/skills/neon-functions/references/sentry.md',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'text/html'
      );

      const response = await middleware(req);

      const markdownFetchCalls = global.fetch.mock.calls.filter(
        ([url]) => url !== 'https://neonapi.io/t.js'
      );
      expect(markdownFetchCalls).toHaveLength(0);
      expect(response.type).toBe('next');
    });

    it('should pass through static .md files under docs/ai/ for AI agents too', async () => {
      const req = createMockRequest(
        '/docs/ai/skills/neon-functions/references/sentry.md',
        'Claude/1.0',
        '*/*'
      );

      const response = await middleware(req);

      const markdownFetchCalls = global.fetch.mock.calls.filter(
        ([url]) => url !== 'https://neonapi.io/t.js'
      );
      expect(markdownFetchCalls).toHaveLength(0);
      expect(response.type).toBe('next');
    });

    it.each(['/docs/reference/api/llms.txt', '/docs/reference/api/llms-full.txt'])(
      'should pass through static API reference indexes for AI agents: %s',
      async (path) => {
        const req = createMockRequest(path, 'curl/8.0', '*/*');

        const response = await middleware(req);

        const markdownFetchCalls = global.fetch.mock.calls.filter(
          ([url]) => url !== 'https://neonapi.io/t.js'
        );
        expect(markdownFetchCalls).toHaveLength(0);
        expect(response.type).toBe('next');
      }
    );
  });

  describe('Missing .md → markdown 404 (static manifest)', () => {
    const nonAnalyticsFetches = () =>
      global.fetch.mock.calls.filter(([url]) => url !== 'https://neonapi.io/t.js');

    // The single LLM beacon fired for this request (or null). Asserting on it
    // proves every .md read is tracked exactly once with the right llm_404 flag.
    const beacons = () =>
      global.fetch.mock.calls
        .filter(([url]) => url === 'https://neonapi.io/t.js')
        .map(([, opts]) => JSON.parse(opts.body));

    it.each([
      ['out-of-namespace path', '/foo/bar.md'],
      ['deep out-of-namespace path', '/foo/bar/baz.md'],
      ['missing skill reference', '/docs/ai/skills/neon-postgres/references/gone.md'],
      // Unknown skill via a discovery alias: the rewrite target doesn't exist, so
      // return a markdown 404 (not a mislabeled read + HTML 404).
      ['unknown skill alias', '/.well-known/agent-skills/does-not-exist/SKILL.md'],
      ['missing reference via an alias', '/.well-known/agent-skills/neon/references/gone.md'],
    ])('returns a markdown 404 for a missing %s and tracks it', async (_label, path) => {
      const req = createMockRequest(path, 'Mozilla/5.0', 'text/html');

      const response = await middleware(req);

      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('text/markdown');
      expect(response.headers.get('x-content-source')).toBe('agent-404');
      expect(response.headers.get('x-robots-tag')).toBe('noindex');
      // No filesystem/markdown fetch — the manifest is a Set lookup.
      expect(nonAnalyticsFetches()).toHaveLength(0);
      // Tracked once as a 404.
      expect(beacons()).toEqual([
        expect.objectContaining({
          data: expect.objectContaining({ llm_agent: true, llm_404: true }),
        }),
      ]);
    });

    it.each([
      ['real static file', '/pricing.md'],
      ['Claimable Neon auth protocol', '/auth.md'],
      ['real skill SKILL.md', '/docs/ai/skills/neon-postgres/SKILL.md'],
      // Rewrite-backed skill-discovery aliases: no physical file at the request
      // path (next.config rewrites to a real SKILL.md), so the proxy must pass
      // them through rather than 404, or agent discovery breaks.
      ['/skill.md alias', '/skill.md'],
      ['.well-known agent-skills alias', '/.well-known/agent-skills/neon-postgres/SKILL.md'],
      ['docs .well-known alias', '/docs/.well-known/agent-skills/neon-postgres/SKILL.md'],
      // SKILL.md links references relatively, so agents request them under the alias too.
      [
        '.well-known agent-skills reference',
        '/.well-known/agent-skills/neon/references/getting-started.md',
      ],
      ['.well-known skills reference', '/.well-known/skills/neon/references/getting-started.md'],
      [
        'docs .well-known reference',
        '/docs/.well-known/agent-skills/neon/references/getting-started.md',
      ],
      [
        'nested .well-known reference',
        '/.well-known/agent-skills/neon-postgres-agent-platforms/references/application-rest-api/CURL_REFERENCE.md',
      ],
      // Route-handler sitemap and its rewrite-backed aliases: no file in public/.
      ['Markdown sitemap', '/docs/sitemap.md'],
      ['root Markdown sitemap alias', '/sitemap.md'],
      ['.well-known Markdown sitemap alias', '/.well-known/sitemap.md'],
    ])('passes through a %s, tracks the read, no markdown fetch', async (_label, path) => {
      const req = createMockRequest(path, 'Mozilla/5.0', 'text/html');

      const response = await middleware(req);

      expect(response.type).toBe('next');
      // Static .md must stay noindex (the isContentRoute branch would otherwise
      // set it; this short-circuit carries it forward).
      expect(response.headers.get('x-robots-tag')).toBe('noindex');
      // Served statically / by rewrite — no markdown fetch, just the beacon.
      expect(nonAnalyticsFetches()).toHaveLength(0);
      // Tracked once as a read (not a 404).
      expect(beacons()).toEqual([
        expect.objectContaining({
          data: expect.objectContaining({ llm_agent: true, llm_404: false }),
        }),
      ]);
    });
  });

  describe('OAuth discovery probes', () => {
    it.each([
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/docs/mcp',
      '/.well-known/oauth-authorization-server',
      '/.well-known/oauth-authorization-server/docs/mcp',
      '/.well-known/oauth-authorization-server/claimable/extra',
      '/.well-known/openid-configuration',
      '/docs/mcp/.well-known/oauth-protected-resource',
      '/docs/mcp/.well-known/openid-configuration',
    ])('answers %s with a small JSON 404', async (path) => {
      const response = await middleware(
        createMockRequest(path, 'codex-mcp-client/0.174.0', 'application/json')
      );

      expect(response.status).toBe(404);
      expect(response.headers.get('content-type')).toContain('application/json');
      expect(await response.json()).toEqual(expect.objectContaining({ error: 'not_found' }));
    });

    it.each([
      '/.well-known/oauth-authorization-server/claimable',
      '/.well-known/oauth-authorization-server/claimable/',
    ])('lets %s pass through to its route handler', async (path) => {
      const response = await middleware(
        createMockRequest(path, 'codex-mcp-client/0.174.0', 'application/json')
      );

      expect(response.type).toBe('next');
      expect(response.status).not.toBe(404);
    });

    it('leaves other .well-known files alone', async () => {
      const response = await middleware(
        createMockRequest('/.well-known/security.txt', 'Mozilla/5.0', 'text/plain')
      );

      expect(response.status).not.toBe(404);
    });
  });

  describe('Trailing punctuation on content paths', () => {
    it.each([
      ['/docs/introduction/regions)', '/docs/introduction/regions'],
      ["/docs/data-types/json'", '/docs/data-types/json'],
      ['/docs/introduction/regions%60', '/docs/introduction/regions'],
      ['/docs/introduction/regions%22', '/docs/introduction/regions'],
      ['/docs/introduction/regions).', '/docs/introduction/regions'],
      ['/postgresql/tutorial/select]', '/postgresql/tutorial/select'],
    ])('308s %s to %s', async (path, target) => {
      const response = await middleware(createMockRequest(path, 'Mozilla/5.0', 'text/html'));

      expect(response.status).toBe(308);
      expect(new URL(response.headers.get('location')).pathname).toBe(target);
    });

    it.each(['/docs/introduction/regions', '/guides/next-upload-files', '/about-us)'])(
      'does not redirect %s',
      async (path) => {
        const response = await middleware(createMockRequest(path, 'Mozilla/5.0', 'text/html'));

        expect(response.status).not.toBe(308);
      }
    );
  });

  describe('Single-beacon invariant on transient error', () => {
    it('agent .md whose first /md fetch throws is tracked exactly once', async () => {
      // Agent branch fetch throws → it tracks (is404:false) and falls through to
      // the isContentRoute branch, which re-fetches successfully. That branch must
      // NOT track again (it's gated on !isAgent), or the request double-counts.
      let mdFetches = 0;
      global.fetch = vi.fn((url) => {
        if (url === 'https://neonapi.io/t.js') return Promise.resolve({ ok: true });
        mdFetches += 1;
        if (mdFetches === 1) return Promise.reject(new Error('transient network error'));
        return Promise.resolve({ ok: true, status: 200, text: () => Promise.resolve('# Doc') });
      });

      const req = createMockRequest('/docs/introduction.md', 'Claude/1.0', '*/*');
      const response = await middleware(req);

      const beacons = global.fetch.mock.calls.filter(([url]) => url === 'https://neonapi.io/t.js');
      expect(beacons).toHaveLength(1); // exactly one, despite the retry
      expect(mdFetches).toBe(2); // the retry still happened (availability preserved)
      const text = await response.text();
      expect(text).toContain('# Doc'); // served from the successful retry
    });
  });

  describe('LLM beacon lifecycle and diagnostics', () => {
    beforeEach(() => {
      vi.stubEnv('LLM_ANALYTICS_DEBUG', 'false');
      global.fetch = vi.fn(() => Promise.resolve({ ok: true, status: 200 }));
      vi.spyOn(console, 'info').mockImplementation(() => {});
      vi.spyOn(console, 'warn').mockImplementation(() => {});
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });

    it.each([200, 404])(
      'returns Markdown HTTP %s while waitUntil owns the pending beacon',
      async (status) => {
        let acceptBeacon;
        const pending = new Promise((resolve) => {
          acceptBeacon = resolve;
        });
        global.fetch.mockImplementation((url) =>
          url === 'https://neonapi.io/t.js'
            ? pending
            : Promise.resolve(new Response('# Markdown', { status }))
        );
        const event = { waitUntil: vi.fn() };
        const response = await middleware(
          createMockRequest('/docs/introduction', 'ChatGPT-User', '*/*'),
          event
        );

        expect(response.status).toBe(status);
        expect(event.waitUntil).toHaveBeenCalledTimes(1);
        expect(
          global.fetch.mock.calls.filter(([url]) => url === 'https://neonapi.io/t.js')
        ).toHaveLength(1);
        acceptBeacon({ ok: true, status: 204 });
        await expect(event.waitUntil.mock.calls[0][0]).resolves.toEqual({
          outcome: 'accepted',
          http_status: 204,
        });
      }
    );

    it('preserves the page response when the collector returns HTTP 503', async () => {
      global.fetch.mockImplementation((url) =>
        Promise.resolve(
          url === 'https://neonapi.io/t.js'
            ? new Response('', { status: 503 })
            : new Response('# Available Markdown')
        )
      );
      const event = { waitUntil: vi.fn() };
      const response = await middleware(
        createMockRequest('/docs/introduction', 'ChatGPT-User', '*/*'),
        event
      );
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('# Available Markdown');
      await expect(event.waitUntil.mock.calls[0][0]).resolves.toMatchObject({
        outcome: 'http_error',
      });
      expect(JSON.parse(console.warn.mock.calls[0][0]).http_status).toBe(503);
    });

    it('does not send a second beacon if reading a successful Markdown body throws', async () => {
      global.fetch.mockImplementation((url) =>
        Promise.resolve(
          url === 'https://neonapi.io/t.js'
            ? { ok: true, status: 200 }
            : { ok: true, text: () => Promise.reject(new Error('Body stream failed')) }
        )
      );
      const response = await middleware(
        createMockRequest('/docs/introduction', 'ChatGPT-User', '*/*')
      );
      expect(response.type).toBe('next');
      expect(
        global.fetch.mock.calls.filter(([url]) => url === 'https://neonapi.io/t.js')
      ).toHaveLength(1);
    });

    it('keeps the moved-page 308 and schedules exactly one beacon', async () => {
      global.fetch.mockImplementation((url, options) => {
        if (url === 'https://neonapi.io/t.js') return Promise.resolve({ ok: true, status: 200 });
        if (options?.redirect === 'manual') {
          return Promise.resolve(
            new Response(null, {
              status: 308,
              headers: { location: '/docs/cli/login' },
            })
          );
        }
        return Promise.resolve(new Response('', { status: 404 }));
      });
      const event = { waitUntil: vi.fn() };
      const response = await middleware(
        createMockRequest('/docs/cli/auth.md', 'ChatGPT-User', 'text/html'),
        event
      );
      expect(response.status).toBe(308);
      expect(response.url.pathname).toBe('/docs/cli/login.md');
      expect(event.waitUntil).toHaveBeenCalledTimes(1);
      await event.waitUntil.mock.calls[0][0];
      expect(
        global.fetch.mock.calls.filter(([url]) => url === 'https://neonapi.io/t.js')
      ).toHaveLength(1);
    });

    it('does not add a beacon for an ordinary HTML request', async () => {
      const event = { waitUntil: vi.fn() };
      const response = await middleware(
        createBrowserRequest('/docs/introduction', 'Mozilla/5.0', 'text/html'),
        event
      );
      expect(response.type).toBe('next');
      expect(global.fetch).not.toHaveBeenCalled();
      expect(event.waitUntil).not.toHaveBeenCalled();
      expect(console.info).not.toHaveBeenCalled();
    });

    it('logs an untracked early redirect when diagnostics are enabled', async () => {
      vi.stubEnv('LLM_ANALYTICS_DEBUG', 'true');
      const response = await middleware(
        createMockRequest(
          '/docs/ai/skills/neon-postgres/references/what-is-neon.md',
          'ChatGPT-User'
        )
      );
      expect(response.status).toBe(308);
      expect(JSON.parse(console.info.mock.calls[0][0])).toMatchObject({
        type: 'llm_request',
        branch: 'redirect',
        proxy_status: 308,
        beacon_scheduled: false,
      });
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('logs the blog .md read the proxy counted', async () => {
      vi.stubEnv('LLM_ANALYTICS_DEBUG', 'true');
      global.fetch.mockImplementation((url) =>
        Promise.resolve(
          url === 'https://neonapi.io/t.js'
            ? { ok: true, status: 200 }
            : new Response('# Blog post', { headers: { 'X-Content-Source': 'markdown' } })
        )
      );
      const req = createMockRequest('/blog/example-post.md', 'ChatGPT-User');
      req.headers.set('x-vercel-id', 'fra1::blog-request');
      const event = { waitUntil: vi.fn() };
      const response = await middleware(req, event);
      await event.waitUntil.mock.calls[0][0];

      expect(await response.text()).toBe('# Blog post');
      const logs = console.info.mock.calls.map(([line]) => JSON.parse(line));
      expect(logs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            type: 'llm_request',
            request_id: 'fra1::blog-request',
            branch: 'markdown',
            beacon_scheduled: true,
            beacon_branch: 'blog-markdown',
          }),
        ])
      );
    });
  });

  describe('Blog posts and full-site agent counting', () => {
    const CHATGPT_USER =
      'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot';
    const BROWSER = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';
    const beaconCalls = () =>
      global.fetch.mock.calls.filter(([url]) => url === 'https://neonapi.io/t.js');
    const withClone = (req) => {
      req.nextUrl.clone = () => new URL(req.url);
      return req;
    };

    // Blog markdown comes from the route handler at /blog/[slug]/md; the proxy
    // fetches it, returns the body, and counts the read.
    const mockBlogRoute = (route) => {
      global.fetch.mockImplementation((url) => {
        if (url === 'https://neonapi.io/t.js') return Promise.resolve({ ok: true, status: 200 });
        if (url === 'https://neon.com/blog/example-post/md') return route();
        return Promise.reject(new Error(`unexpected fetch ${url}`));
      });
    };
    const blogPost = () =>
      Promise.resolve(
        new Response('# Blog post', {
          headers: {
            'Content-Type': 'text/markdown; charset=utf-8',
            'X-Content-Source': 'markdown',
            'X-Robots-Tag': 'noindex',
            'X-LLMs-Txt': '/blog/llms.txt',
          },
        })
      );

    it.each([
      ['Accept: text/markdown', 'Mozilla/5.0', 'text/markdown'],
      ['an agent UA without HTML in Accept', 'Claude-User/1.0', '*/*'],
    ])(
      'serves /blog/[slug] as the post markdown for %s and counts it under the .md URL',
      async (_label, userAgent, accept) => {
        mockBlogRoute(blogPost);
        const event = { waitUntil: vi.fn() };
        const req = withClone(createMockRequest('/blog/example-post', userAgent, accept));
        const response = await middleware(req, event);

        expect(response.status).toBe(200);
        expect(await response.text()).toBe('# Blog post');
        expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
        expect(response.headers.get('Vary')).toBe('Accept, User-Agent');
        expect(beaconCalls()).toHaveLength(1);
        expect(event.waitUntil).toHaveBeenCalledTimes(1);
        const payload = JSON.parse(beaconCalls()[0][1].body);
        expect(payload.zarazData.l).toBe('https://neon.com/blog/example-post.md');
        expect(payload.data).toMatchObject({ llm_agent: true, llm_404: false });
      }
    );

    it('logs a negotiated blog read under the same branch as docs (agent-markdown)', async () => {
      vi.stubEnv('LLM_ANALYTICS_DEBUG', 'true');
      vi.spyOn(console, 'info').mockImplementation(() => {});
      mockBlogRoute(blogPost);
      await middleware(
        withClone(createMockRequest('/blog/example-post', 'Claude-User/1.0', 'text/markdown'))
      );
      const logs = console.info.mock.calls.map(([line]) => JSON.parse(line));
      expect(logs).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: 'llm_request', beacon_branch: 'agent-markdown' }),
        ])
      );
      vi.unstubAllEnvs();
    });

    it('serves /blog/[slug].md from the route and counts it once', async () => {
      mockBlogRoute(blogPost);
      const response = await middleware(
        withClone(createMockRequest('/blog/example-post.md', 'axios/1.7', '*/*'))
      );

      expect(response.status).toBe(200);
      expect(await response.text()).toBe('# Blog post');
      expect(response.headers.get('X-Content-Source')).toBe('markdown');
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex');
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=60, s-maxage=300');
      expect(response.headers.get('x-middleware-rewrite')).toBeNull();
      // Same as docs markdown, which always varies on the negotiation inputs.
      expect(response.headers.get('Vary')).toBe('Accept, User-Agent');
      // The route is fetched with a neutral UA so it isn't counted again.
      const routeCall = global.fetch.mock.calls.find(([url]) => url.endsWith('/md'));
      expect(routeCall[1].headers['User-Agent']).toBe('neon-blog-markdown-proxy');
      expect(beaconCalls()).toHaveLength(1);
      expect(JSON.parse(beaconCalls()[0][1].body).data.llm_404).toBe(false);
    });

    it('counts a missing blog post as a 404 read and returns the markdown 404', async () => {
      mockBlogRoute(() =>
        Promise.resolve(
          new Response('# Page Not Found', {
            status: 404,
            headers: {
              'X-Content-Source': 'agent-404',
              Link: '</blog/llms.txt>; rel="llms-txt"',
            },
          })
        )
      );
      const response = await middleware(
        withClone(createMockRequest('/blog/example-post.md', 'axios/1.7', '*/*'))
      );

      expect(response.status).toBe(404);
      expect(await response.text()).toBe('# Page Not Found');
      expect(response.headers.get('Link')).toBe('</blog/llms.txt>; rel="llms-txt"');
      expect(beaconCalls()).toHaveLength(1);
      expect(JSON.parse(beaconCalls()[0][1].body).data.llm_404).toBe(true);
    });

    it('serves a blog route 5xx without counting it', async () => {
      mockBlogRoute(() => Promise.resolve(new Response('# Service Unavailable', { status: 502 })));
      const response = await middleware(
        withClone(createMockRequest('/blog/example-post.md', 'axios/1.7', '*/*'))
      );

      expect(response.status).toBe(502);
      expect(response.headers.get('Cache-Control')).toBeNull();
      expect(beaconCalls()).toHaveLength(0);
    });

    it('falls back to the route handler, uncounted, when the fetch throws', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      mockBlogRoute(() => Promise.reject(new Error('fetch failed')));
      const response = await middleware(
        withClone(createMockRequest('/blog/example-post.md', 'axios/1.7', '*/*'))
      );

      expect(response.headers.get('x-middleware-rewrite')).toBe(
        'https://neon.com/blog/example-post/md'
      );
      expect(beaconCalls()).toHaveLength(0);
    });

    it('counts a person opening a blog .md in a browser tab as a human pageview', async () => {
      mockBlogRoute(blogPost);
      const req = withClone(createMockRequest('/blog/example-post.md', BROWSER, 'text/html'));
      req.headers.set('sec-fetch-mode', 'navigate');
      req.headers.set('sec-fetch-dest', 'document');
      await middleware(req);

      expect(beaconCalls()).toHaveLength(1);
      const [, options] = beaconCalls()[0];
      expect(JSON.parse(options.body).data.llm_agent).toBe(false);
      expect(options.headers['User-Agent']).toBe(BROWSER);
    });

    it.each([
      ['/pricing', 'https://neon.com/pricing.md'],
      ['/', 'https://neon.com/index.md'],
      ['/docs/introduction', 'https://neon.com/md/docs/introduction.md'],
      ['/docs/introduction.md', 'https://neon.com/md/docs/introduction.md'],
    ])(
      "marks the proxy's own markdown fetch for %s so it isn't counted again",
      async (pathname, markdownUrl) => {
        global.fetch.mockImplementation((url) =>
          Promise.resolve(
            url === 'https://neonapi.io/t.js' ? { ok: true, status: 200 } : new Response('# Page')
          )
        );
        await middleware(
          withClone(createMockRequest(pathname, 'Claude-User/1.0', 'text/markdown'))
        );

        const markdownFetch = global.fetch.mock.calls.find(([url]) => url === markdownUrl);
        expect(markdownFetch[1].headers).toEqual({ Purpose: 'prefetch' });
        expect(beaconCalls()).toHaveLength(1);
      }
    );

    it('does not count a prefetch of a blog .md', async () => {
      mockBlogRoute(blogPost);
      const req = withClone(createMockRequest('/blog/example-post.md', BROWSER, '*/*'));
      req.headers.set('purpose', 'prefetch');
      const response = await middleware(req);

      expect(await response.text()).toBe('# Blog post');
      expect(beaconCalls()).toHaveLength(0);
    });

    it('passes browsers through to the blog post HTML without a beacon', async () => {
      const response = await middleware(
        withClone(createBrowserRequest('/blog/example-post', BROWSER, 'text/html'))
      );
      expect(response.type).toBe('next');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each(['/blog/category/engineering', '/blog/rss.xml', '/blog/llms.txt'])(
      'does not treat %s as a blog post',
      async (pathname) => {
        const response = await middleware(
          withClone(createMockRequest(pathname, 'Mozilla/5.0', 'text/markdown'))
        );
        expect(response.headers.get('x-middleware-rewrite')).toBeNull();
      }
    );

    it.each(['/blog/example-post', '/blog/category/engineering', '/security', '/startups'])(
      'counts a named AI agent that is served the HTML of %s',
      async (pathname) => {
        const event = { waitUntil: vi.fn() };
        const response = await middleware(
          withClone(createMockRequest(pathname, CHATGPT_USER, 'text/html,*/*;q=0.8')),
          event
        );

        expect(response.type).toBe('next');
        expect(beaconCalls()).toHaveLength(1);
        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(event.waitUntil).toHaveBeenCalledTimes(1);
        const payload = JSON.parse(beaconCalls()[0][1].body);
        expect(payload.data.llm_agent).toBe(true);
        expect(payload.zarazData.l).toBe(`https://neon.com${pathname}`);
      }
    );

    const readerOf = () => JSON.parse(beaconCalls()[0][1].body).data;

    it.each([
      ['python-requests/2.32.3', 'unknown'],
      ['Wget/1.24.5', 'unknown'],
      ['Go-http-client/2.0', 'unknown'],
      [
        'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
        'search-crawler',
      ],
      ['Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)', 'search-crawler'],
    ])('counts %s served the HTML of a page as llm_reader=%s', async (userAgent, reader) => {
      const response = await middleware(
        withClone(createMockRequest('/docs/introduction', userAgent, 'text/html,*/*'))
      );

      expect(response.type).toBe('next');
      expect(beaconCalls()).toHaveLength(1);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: reader });
    });

    // Next.js strips rsc/next-router-* headers before the proxy runs, so a
    // browser's background requests are recognized by Sec-Fetch-Mode.
    it.each([
      ['a Next.js prefetch from a person', BROWSER],
      ['a prefetch inside ChatGPT agent', `${BROWSER} (compatible; Claude-Agent/1.0)`],
    ])('does not count %s (Sec-Fetch-Mode: cors)', async (_label, userAgent) => {
      const req = withClone(createMockRequest('/docs/introduction', userAgent, '*/*'));
      req.headers.set('sec-fetch-mode', 'cors');
      req.headers.set('sec-fetch-dest', 'empty');
      const response = await middleware(req);

      expect(response.type).toBe('next');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each([
      ['Claude-User/1.0', 'ai-assistant'],
      ['axios/1.7', 'unknown'],
      ['python-requests/2.32.3', 'unknown'],
    ])('labels a docs .md read by %s as llm_reader=%s', async (userAgent, reader) => {
      mockFetchByUrl({ md: { ok: true, status: 200, text: () => Promise.resolve('# Intro') } });
      await middleware(createMockRequest('/docs/introduction.md', userAgent, '*/*'));

      expect(beaconCalls()).toHaveLength(1);
      expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: reader });
    });

    it.each(['HEAD', 'OPTIONS'])('does not count a %s request to a page', async (method) => {
      const req = withClone(createMockRequest('/security', 'python-requests/2.32.3', '*/*'));
      req.method = method;
      await middleware(req);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each(['/llms.txt', '/blog/llms.txt', '/.well-known/ai-catalog.json', '/models.json'])(
      'counts a person opening the discovery file %s as a human pageview',
      async (pathname) => {
        const response = await middleware(
          withClone(createBrowserRequest(pathname, BROWSER, 'text/html'))
        );

        expect(response.type).toBe('next');
        expect(beaconCalls()).toHaveLength(1);
        expect(readerOf()).toMatchObject({ llm_agent: false, llm_reader: 'human' });
        expect(beaconCalls()[0][1].headers['User-Agent']).toBe(BROWSER);
      }
    );

    it.each([
      ['/.well-known/mcp', 'curl/8.7.1', 'unknown'],
      ['/.well-known/mcp/server-card.json', 'Claude-User/1.0', 'ai-assistant'],
      ['/.well-known/oauth-authorization-server/claimable', 'codex-mcp-client/0.174.0', 'unknown'],
      ['/models.json', 'python-requests/2.32.3', 'unknown'],
      ['/llms.txt', 'Mozilla/5.0 (compatible; Googlebot/2.1)', 'search-crawler'],
    ])('counts %s fetched by %s once as llm_reader=%s', async (pathname, userAgent, reader) => {
      const response = await middleware(withClone(createMockRequest(pathname, userAgent, '*/*')));

      expect(response.type).toBe('next');
      expect(beaconCalls()).toHaveLength(1);
      expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: reader });
    });

    it.each([
      [
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot',
        'ai-crawler',
      ],
      [
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
        'ai-crawler',
      ],
      ['Mozilla/5.0 (compatible; ChatGPT-User/1.0; +https://openai.com/bot)', 'ai-assistant'],
      [
        'Mozilla/5.0 (compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)',
        'ai-assistant',
      ],
    ])('labels %s served the HTML of a page as llm_reader=%s', async (userAgent, reader) => {
      await middleware(withClone(createMockRequest('/security', userAgent, 'text/html')));

      expect(beaconCalls()).toHaveLength(1);
      expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: reader });
    });

    // A browser engine runs the page's analytics script, which counts the view
    // once. Counting it on the server too would double it.
    it.each([
      [
        'a headless browser',
        'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0 Safari/537.36',
        {},
      ],
      ['an agent UA browser', `${BROWSER} (compatible; Claude-Agent/1.0)`, {}],
      [
        'Google-Agent',
        `${BROWSER} (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)`,
        {},
      ],
      ['ChatGPT agent (Signature-Agent)', BROWSER, { 'signature-agent': '"https://chatgpt.com"' }],
    ])(
      'leaves %s navigating to an HTML page to the browser script (no server pageview)',
      async (_label, userAgent, extraHeaders) => {
        const req = withClone(createBrowserRequest('/blog/example-post', userAgent, 'text/html'));
        for (const [name, value] of Object.entries(extraHeaders)) req.headers.set(name, value);
        const response = await middleware(req);

        expect(response.type).toBe('next');
        expect(global.fetch).not.toHaveBeenCalled();
      }
    );

    // Named AI assistants, AI crawlers and search crawlers are counted on the
    // server even when they send browser navigation headers: for some
    // (PerplexityBot, Bytespider, meta-externalagent, some ChatGPT-User and
    // Claude-User fetches) no browser-script pageview arrives, so they'd be
    // counted nowhere otherwise.
    it.each([
      [
        'ChatGPT-User',
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
        'ai-assistant',
      ],
      ['Claude-User', 'Claude-User/1.0', 'ai-assistant'],
      [
        'Perplexity-User',
        'Mozilla/5.0 (compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)',
        'ai-assistant',
      ],
      [
        'a ChatGPT-User fetch rendered in headless Chrome',
        'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0 Safari/537.36 (compatible; ChatGPT-User/1.0)',
        'ai-assistant',
      ],
      [
        'PerplexityBot',
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
        'ai-crawler',
      ],
      [
        'Bytespider',
        'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
        'ai-crawler',
      ],
      [
        'meta-externalagent',
        'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/web-crawlers)',
        'ai-crawler',
      ],
      [
        'Baiduspider-render',
        'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Baiduspider-render/2.0; +http://www.baidu.com/search/spider.html)',
        'search-crawler',
      ],
    ])(
      'counts %s navigating to an HTML page once on the server',
      async (_label, userAgent, reader) => {
        const response = await middleware(
          withClone(createBrowserRequest('/blog/example-post', userAgent, 'text/html'))
        );

        expect(response.type).toBe('next');
        expect(beaconCalls()).toHaveLength(1);
        expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: reader });
      }
    );

    it('counts a ChatGPT-User fetch that signs with Web Bot Auth and navigates like a browser', async () => {
      const req = withClone(
        createBrowserRequest(
          '/blog/example-post',
          'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot',
          'text/html'
        )
      );
      req.headers.set('signature-agent', '"https://chatgpt.com"');
      await middleware(req);

      expect(beaconCalls()).toHaveLength(1);
      expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: 'ai-assistant' });
    });

    it('does not count a named crawler prefetching a page (Sec-Fetch-Mode: cors)', async () => {
      const req = withClone(
        createMockRequest(
          '/docs/introduction',
          'Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
          '*/*'
        )
      );
      req.headers.set('sec-fetch-mode', 'cors');
      req.headers.set('sec-fetch-dest', 'empty');
      await middleware(req);

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it.each([
      [
        'a search crawler rendering pages',
        'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.0.0 Safari/537.36',
        {},
        'search-crawler',
      ],
      [
        'a headless browser',
        'Mozilla/5.0 (X11; Linux x86_64) HeadlessChrome/131.0 Safari/537.36',
        {},
        'unknown',
      ],
      [
        'ChatGPT agent (Signature-Agent)',
        BROWSER,
        { 'signature-agent': '"https://chatgpt.com"' },
        'ai-assistant',
      ],
    ])(
      'counts %s opening a .md once on the server, since a .md runs no browser script',
      async (_label, userAgent, extraHeaders, reader) => {
        const req = createBrowserRequest('/docs/introduction.md', userAgent, 'text/html');
        for (const [name, value] of Object.entries(extraHeaders)) req.headers.set(name, value);
        mockFetchByUrl({ md: { ok: true, status: 200, text: () => Promise.resolve('# Intro') } });
        await middleware(req);

        expect(beaconCalls()).toHaveLength(1);
        expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: reader });
      }
    );

    it("marks the proxy's redirect probe for a missing .md so it isn't counted as a page read", async () => {
      mockFetchByUrl({
        md: { ok: false, status: 404 },
        probe: { status: 200, headers: new Headers() },
      });
      await middleware(createMockRequest('/docs/introduction/missing.md', 'axios/1.7', '*/*'));

      const probe = global.fetch.mock.calls.find(([, options]) => options?.redirect === 'manual');
      expect(probe[1].headers).toMatchObject({ Purpose: 'prefetch' });
      expect(beaconCalls()).toHaveLength(1);
    });

    // Node.js's fetch sends Sec-Fetch-Mode: cors but no Sec-Fetch-Dest, so it
    // isn't a browser: it gets markdown and is counted like any agent.
    it('serves markdown to an agent on Node.js fetch and counts the read', async () => {
      mockFetchByUrl({ md: { ok: true, status: 200, text: () => Promise.resolve('# Intro') } });
      const req = createMockRequest('/docs/introduction', 'node', 'text/markdown');
      req.headers.set('sec-fetch-mode', 'cors');
      const response = await middleware(req);

      expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(beaconCalls()).toHaveLength(1);
      expect(readerOf()).toMatchObject({ llm_agent: true, llm_reader: 'unknown' });
    });

    it('counts Node.js fetch served the HTML of a page', async () => {
      const req = withClone(createMockRequest('/security', 'node', '*/*'));
      req.headers.set('sec-fetch-mode', 'cors');
      await middleware(req);

      expect(beaconCalls()).toHaveLength(1);
    });

    // Only GET reads a page: HEAD (monitors) and OPTIONS (CORS preflights) are
    // skipped on the markdown branches too, not only the HTML fallback.
    it.each([
      ['HEAD', '/docs/introduction.md', 'axios/1.7', '*/*'],
      ['OPTIONS', '/docs/introduction.md', 'axios/1.7', '*/*'],
      ['OPTIONS', '/pricing', 'Claude-User/1.0', 'text/markdown'],
      ['HEAD', '/docs/introduction', 'Claude-User/1.0', 'text/markdown'],
      ['HEAD', '/llms.txt', 'curl/8.7.1', '*/*'],
    ])('does not count a %s request to %s', async (method, pathname, userAgent, accept) => {
      mockFetchByUrl({ md: { ok: true, status: 200, text: () => Promise.resolve('# Page') } });
      const req = withClone(createMockRequest(pathname, userAgent, accept));
      req.method = method;
      await middleware(req);

      expect(beaconCalls()).toHaveLength(0);
    });

    it.each(['HEAD', 'OPTIONS'])('does not count a %s request to a blog .md', async (method) => {
      mockBlogRoute(blogPost);
      const req = withClone(createMockRequest('/blog/example-post.md', 'axios/1.7', '*/*'));
      req.method = method;
      await middleware(req);

      expect(beaconCalls()).toHaveLength(0);
    });

    it('does not count a named AI agent prefetching a page', async () => {
      const req = withClone(createMockRequest('/security', CHATGPT_USER, 'text/html'));
      req.headers.set('purpose', 'prefetch');
      await middleware(req);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('counts a generic agent (non-HTML Accept) on a marketing page once and serves HTML', async () => {
      const response = await middleware(
        withClone(createMockRequest('/security', 'curl/8.7.1', '*/*'))
      );
      expect(response.type).toBe('next');
      expect(beaconCalls()).toHaveLength(1);
    });

    it('does not count people browsing marketing pages (the browser script does)', async () => {
      const { checkCookie } = await import('app/actions');
      const response = await middleware(
        withClone(createBrowserRequest('/security', BROWSER, 'text/html'))
      );
      expect(response.type).toBe('next');
      expect(global.fetch).not.toHaveBeenCalled();
      // The login cookie only drives / and /home.
      expect(checkCookie).not.toHaveBeenCalled();
    });

    it('counts a person opening a docs .md in a browser tab as a human pageview', async () => {
      const req = createMockRequest('/docs/introduction.md', BROWSER, 'text/html,*/*;q=0.8');
      req.headers.set('sec-fetch-mode', 'navigate');
      req.headers.set('sec-fetch-dest', 'document');
      mockFetchByUrl({ md: { ok: true, status: 200, text: () => Promise.resolve('# Intro') } });

      const response = await middleware(req);

      expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(beaconCalls()).toHaveLength(1);
      const [, options] = beaconCalls()[0];
      expect(JSON.parse(options.body).data.llm_agent).toBe(false);
      expect(options.headers['User-Agent']).toBe(BROWSER);
    });

    describe('matcher covers every page', () => {
      // Compile the matcher the way Next does, then check real page routes.
      const matchers = () => {
        const { tryToParsePath } = require('next/dist/lib/try-to-parse-path');
        return middlewareConfig.matcher.map(
          (source) => new RegExp(tryToParsePath(source).regexStr)
        );
      };
      const isMatched = (pathname) => matchers().some((regex) => regex.test(pathname));

      it('leaves Function Registry READMEs to the registry route', () => {
        expect(isMatched('/functions/registry/upload-alt-text/README.md')).toBe(false);
        expect(isMatched('/foo/bar.md')).toBe(true);
        expect(isMatched('/functions/templates/upload-alt-text.md')).toBe(true);
      });

      // Pages under src/app, as URL paths with sample values for dynamic segments.
      const appPagePaths = () => {
        const fs = require('fs');
        const path = require('path');
        const appDir = path.join(process.cwd(), 'src/app');
        const pages = [];
        const walk = (dir) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const abs = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(abs);
            else if (/^page\.jsx?$/.test(entry.name)) pages.push(path.relative(appDir, dir));
          }
        };
        walk(appDir);
        return pages.map(
          (route) =>
            `/${route
              .split(path.sep)
              .filter((segment) => !/^\(.*\)$/.test(segment)) // route groups aren't in the URL
              .map((segment) =>
                segment.startsWith('[...') || segment.startsWith('[[...')
                  ? 'a/b'
                  : segment.startsWith('[')
                    ? 'example'
                    : segment
              )
              .join('/')}`.replace(/\/$/, '') || '/'
        );
      };

      // Not content: auth redirects and draft previews.
      const UNTRACKED_PAGES = ['/login', '/signup', '/blog-preview'];
      // src/app/[slug] is checked through content/pages below.
      const isUntracked = (pathname) =>
        pathname === '/example' ||
        UNTRACKED_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));

      it('matches every page route under src/app', () => {
        const missing = appPagePaths().filter((page) => !isUntracked(page) && !isMatched(page));
        expect(missing).toEqual([]);
      });

      it('matches every page rendered from content/pages', () => {
        const fs = require('fs');
        const pages = fs
          .readdirSync(require('path').join(process.cwd(), 'content/pages'))
          .filter((name) => name.endsWith('.md'))
          .map((name) => `/${name.slice(0, -3)}`);
        expect(pages.filter((page) => !isMatched(page))).toEqual([]);
      });

      it.each([
        '/blog/rss.xml',
        '/blog/example-post/md',
        '/mcp',
        '/api/search',
        '/images/social-previews/blog.jpg',
        '/_next/static/chunks/main.js',
      ])('does not run on %s', (pathname) => {
        expect(isMatched(pathname)).toBe(false);
      });

      it.each([
        '/llms.txt',
        '/llms-full.txt',
        '/blog/llms.txt',
        '/docs/llms.txt',
        '/.well-known/mcp',
        '/.well-known/mcp/server-card.json',
        '/.well-known/ai-catalog.json',
        '/models',
        '/models.json',
      ])('runs on the agent discovery file %s', (pathname) => {
        expect(isMatched(pathname)).toBe(true);
      });
    });
  });

  describe('Response headers validation', () => {
    it('should include correct cache headers for markdown responses', async () => {
      const req = createMockRequest('/docs/introduction', 'Claude/1.0', '*/*');
      mockMarkdownFetch('# Test');

      const response = await middleware(req);

      // Preserve the existing short Markdown cache policy.
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=60, s-maxage=300');
      expect(response.headers.get('X-Robots-Tag')).toBe('noindex');
    });

    it('should set correct content type for markdown', async () => {
      const req = createMockRequest('/docs/introduction', 'Claude/1.0', '*/*');
      mockMarkdownFetch('# Test');

      const response = await middleware(req);

      expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    });
  });

  describe('Homepage markdown negotiation', () => {
    it('serves text/markdown with Vary: Accept for / when Accept: text/markdown', async () => {
      mockMarkdownFetch('# Neon\n\n## When to use Neon\n');
      const req = createMockRequest('/', 'Mozilla/5.0', 'text/markdown');
      const res = await middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(res.headers.get('Vary')).toContain('Accept');
      // The markdown fetch must have targeted /index.md
      expect(global.fetch.mock.calls[0][0]).toBe('https://neon.com/index.md');
    });

    it('serves markdown for /home to agents (same file as /)', async () => {
      mockMarkdownFetch('# Neon\n');
      const req = createMockRequest('/home', 'ChatGPT-User', 'text/markdown');
      const res = await middleware(req);

      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
      expect(global.fetch.mock.calls[0][0]).toBe('https://neon.com/index.md');
    });

    it('does NOT serve markdown for / to a real browser (falls through to next)', async () => {
      // Browser: text/html Accept, Mozilla UA -> not an agent -> no markdown fetch
      const req = createMockRequest('/', 'Mozilla/5.0 (Macintosh) Chrome/128', 'text/html');
      const res = await middleware(req);

      // Not the markdown branch: either a NextResponse.next() ({type:'next'}) or
      // the logged-in redirect. Crucially, Content-Type is not markdown.
      expect(res.headers.get?.('Content-Type')).not.toBe('text/markdown; charset=utf-8');
    });
  });

  describe('AI Agent patterns detection', () => {
    const aiAgents = [
      'ChatGPT-User',
      'OpenAI',
      'Claude',
      'Anthropic',
      'Cursor',
      'Windsurf',
      'Perplexity',
      'GitHub-Copilot',
    ];

    aiAgents.forEach((agent) => {
      it(`should detect ${agent} as AI agent`, async () => {
        const req = createMockRequest('/docs/introduction', agent, '*/*');
        mockMarkdownFetch('# Test');

        const response = await middleware(req);

        expect(global.fetch).toHaveBeenCalled();
        expect(response).toBeInstanceOf(Response);
      });
    });
  });

  describe('Accept header variations', () => {
    const nonHtmlAccepts = ['text/plain', 'application/json', 'application/xml'];

    nonHtmlAccepts.forEach((accept) => {
      it(`should serve markdown with Accept: ${accept}`, async () => {
        const req = createMockRequest('/docs/introduction', 'Mozilla/5.0', accept);
        mockMarkdownFetch('# Test');

        const response = await middleware(req);

        expect(global.fetch).toHaveBeenCalled();
        expect(response).toBeInstanceOf(Response);
      });
    });

    it('should NOT serve markdown with Accept: text/html', async () => {
      const req = createBrowserRequest('/docs/introduction', 'Mozilla/5.0', 'text/html');

      const response = await middleware(req);

      expect(global.fetch).not.toHaveBeenCalled();
      expect(response.type).toBe('next');
    });

    it('should NOT serve markdown with Accept: */*, and counts the non-browser read', async () => {
      const req = createMockRequest('/docs/introduction', 'Mozilla/5.0', '*/*');

      const response = await middleware(req);

      expect(response.type).toBe('next');
      // No markdown fetch; the only fetch is the pageview for this non-browser read.
      const urls = global.fetch.mock.calls.map(([url]) => url);
      expect(urls).toEqual(['https://neonapi.io/t.js']);
      expect(JSON.parse(global.fetch.mock.calls[0][1].body).data.llm_reader).toBe('unknown');
    });
  });
});
