#!/usr/bin/env node

// QA tool for verifying markdown URL serving behavior against a live domain.
//
// Usage: node scripts/test-markdown-urls.js <base-url> [options]
// Options: --verbose, --json, --filter <pattern>, --generate
// Example: node scripts/test-markdown-urls.js https://neon.com
//          node scripts/test-markdown-urls.js http://localhost:3000 --verbose
//          node scripts/test-markdown-urls.js http://localhost:3000 --generate
//          node scripts/test-markdown-urls.js http://localhost:3000 --filter "changelog"
//
// Generating public/md/ locally (so localhost matches production for /md/... fetches)
// ---------------------------------------------------------------------------
// Middleware serves markdown by fetching URLs like /md/changelog/2026-04-03.md, which
// map to files under public/md/. Those files are produced by the LLM Markdown pipeline
// and are not all committed. `npm run dev` regenerates the dynamic AI Gateway and
// backend-platform page mirrors; use `--generate` to refresh the complete docs mirror too.
//
// If tests such as "Changelog entry /docs/changelog/YYYY-MM-DD" fail on localhost with
// agent-404 or 404 for the .md URL, regenerate public/md/ first — or pass --generate
// to this script so it runs the postbuild markdown chain before the HTTP checks:
//
//   node src/scripts/copy-md-content.js
//
// That is the same step as in npm's postbuild (after `next build`). copy-md-content.js
// alone is enough to populate public/md/docs/, public/md/changelog/, etc. for this QA
// script's /md/... checks.
//
// Generating docs/llms.txt (and llms-full.txt)
// ---------------------------------------------------------------------------
// The table-of-contents index at /docs/llms.txt is not created by copy-md-content.js.
// To refresh it locally (writes public/docs/llms.txt):
//
//   node src/scripts/generate-llms-index.js
//
// For the single large bundle (public/docs/llms-full.txt), same postbuild order:
//
//   node src/scripts/generate-llms-full.js
//
// This QA script only sanity-checks that llms.txt is non-empty and mentions Neon; it does
// not require you to run these unless you care about those files matching latest content.
//
// Full production-like asset generation: npm run build  (postbuild runs copy-md-content,
// generate-llms-index, generate-llms-full, then sitemaps)
//
// Optional: --generate runs the full Markdown generation chain before HTTP checks
// (same order as postbuild, minus sitemaps).
//
// Coverage notes (intentional limits of this QA tool)
// ---------------------------------------------------------------------------
// - Matches isAIAgentRequest() in src/utils/ai-agent-detection.js: we test text/markdown,
//   text/plain, application/json (no text/html in Accept), axios UA, and Claude UA — not
//   every UA pattern (got, perplexity, etc.) or application/xml Accept alone.
// - User-Agent sniffing only applies when Accept doesn't include text/html. agent-ua and
//   agent-axios send Accept: */* (markdown); agent-ua-html sends a browser-style Accept
//   with a ChatGPT-User UA and must get HTML, while .md URLs still serve markdown.
//   agent-ua-html-only and agent-axios-html-only cover a bare Accept: text/html.
//   browser-any (browser UA, Accept: */*) is the control: it must get HTML.
// - Root / and /home: assert index.md markdown is served to agents (Accept: markdown / agent
//   UA) and HTML to browsers; login redirects for /home are not exercised.
// - Changelog entry date is pinned; update if that file is removed from content/changelog/.
// - Top-level hub .md URLs (/guides.md, /branching.md): dot-md tests require markdown 404
//   (md-404). Fails on hosts without middleware + rewrite fixes for those paths.

const { spawnSync } = require('child_process');
const path = require('path');

function parseCli(argv) {
  const out = {
    baseUrl: null,
    verbose: false,
    json: false,
    filter: null,
    generate: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--verbose') out.verbose = true;
    else if (a === '--json') out.json = true;
    else if (a === '--generate') out.generate = true;
    else if (a === '--filter') {
      out.filter = argv[i + 1];
      if (!out.filter) {
        console.error('--filter requires a value');
        process.exit(1);
      }
      i += 1;
    } else if (a.startsWith('http://') || a.startsWith('https://')) {
      if (!out.baseUrl) out.baseUrl = a;
    } else if (a.startsWith('--')) {
      console.error(`Unknown option: ${a}`);
      process.exit(1);
    } else {
      console.error(`Unexpected argument: ${a}`);
      process.exit(1);
    }
  }
  return out;
}

const cli = parseCli(process.argv.slice(2));

if (!cli.baseUrl) {
  console.error('Usage: node scripts/test-markdown-urls.js <base-url> [options]');
  console.error('Options:');
  console.error('  --verbose              More detail on failures');
  console.error('  --json                 Machine-readable summary');
  console.error('  --filter <pattern>     Run only matching tests');
  console.error('  --generate             Run copy-md + llms index + llms-full, then test');
  console.error('Examples:');
  console.error('  node scripts/test-markdown-urls.js https://neon.com');
  console.error('  node scripts/test-markdown-urls.js http://localhost:3000 --generate');
  console.error('  node scripts/test-markdown-urls.js http://localhost:3000 --generate --verbose');
  process.exit(1);
}

const BASE_URL = cli.baseUrl;
const VERBOSE = cli.verbose;
const JSON_OUTPUT = cli.json;
const FILTER = cli.filter;

const REPO_ROOT = path.join(__dirname, '..');

function runAssetGenerators() {
  const scripts = [
    'src/scripts/copy-md-content.js',
    'src/scripts/generate-ai-gateway-model-markdown.js',
    'src/scripts/generate-backend-platform-page-markdown.js',
    'src/scripts/generate-llms-index.js',
    'src/scripts/generate-llms-full.js',
  ];

  console.log(`\n\x1b[36mRunning asset generators (postbuild markdown / llms chain)\x1b[0m\n`);

  for (const rel of scripts) {
    const scriptPath = path.join(REPO_ROOT, rel);
    console.log(`  → node ${rel}`);
    const result = spawnSync(process.execPath, [scriptPath], {
      cwd: REPO_ROOT,
      stdio: 'inherit',
    });
    if (result.status !== 0) {
      console.error(`\nAsset step failed: ${rel} (exit ${result.status})`);
      process.exit(result.status ?? 1);
    }
  }
  console.log('');
}

const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const AGENT_UA = 'Claude/1.0';
const AGENT_HTML_UA =
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot';

// ---------------------------------------------------------------------------
// Request mode presets
// ---------------------------------------------------------------------------

const modes = {
  browser: { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml,*/*' },
  /** Control: a wildcard Accept alone doesn't trigger markdown; agent-ua's markdown comes from the UA */
  'browser-any': { 'User-Agent': BROWSER_UA, Accept: '*/*' },
  'accept-md': { 'User-Agent': BROWSER_UA, Accept: 'text/markdown, text/html, */*' },
  /** isAIAgentRequest: agent User-Agent, Accept without text/html */
  'agent-ua': { 'User-Agent': AGENT_UA, Accept: '*/*' },
  /** isAIAgentRequest: agent User-Agent ignored because Accept includes text/html */
  'agent-ua-html': {
    'User-Agent': AGENT_HTML_UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  },
  /** isAIAgentRequest: agent User-Agent ignored for a bare Accept: text/html */
  'agent-ua-html-only': { 'User-Agent': AGENT_UA, Accept: 'text/html' },
  /** isAIAgentRequest: HTTP-client User-Agent ignored for a bare Accept: text/html */
  'agent-axios-html-only': { 'User-Agent': 'axios/1.8.4', Accept: 'text/html' },
  'dot-md': { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml,*/*' },
  /** isAIAgentRequest: prefersNonHtml — no text/html in Accept */
  'accept-plain': { 'User-Agent': BROWSER_UA, Accept: 'text/plain' },
  /** isAIAgentRequest: prefersNonHtml */
  'accept-json': { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
  /** isAIAgentRequest: axios (Claude Code HTTP client) */
  'agent-axios': { 'User-Agent': 'axios/1.8.4', Accept: '*/*' },
};

// ---------------------------------------------------------------------------
// Assertion helpers
// ---------------------------------------------------------------------------

function expectStatus(actual, expected) {
  if (typeof expected === 'number')
    return actual === expected ? null : `status ${actual} !== ${expected}`;
  if (expected === '2xx') return actual >= 200 && actual < 300 ? null : `status ${actual} not 2xx`;
  if (expected === '4xx') return actual >= 400 && actual < 500 ? null : `status ${actual} not 4xx`;
  return null;
}

function expectContentType(actual, pattern) {
  if (!actual) return `Content-Type missing, expected to contain "${pattern}"`;
  return actual.includes(pattern) ? null : `Content-Type "${actual}" does not contain "${pattern}"`;
}

function expectHeader(headers, name, pattern) {
  const val = headers.get(name);
  if (!val) return `header ${name} missing`;
  if (pattern instanceof RegExp)
    return pattern.test(val) ? null : `header ${name}="${val}" does not match ${pattern}`;
  return val.includes(pattern) ? null : `header ${name}="${val}" does not contain "${pattern}"`;
}

function expectBodyContains(body, substring, caseInsensitive = false) {
  const haystack = caseInsensitive ? body.toLowerCase() : body;
  const needle = caseInsensitive ? substring.toLowerCase() : substring;
  return haystack.includes(needle) ? null : `body does not contain "${substring}"`;
}

function expectMarkdownBody(body) {
  const trimmed = body.trimStart();
  if (trimmed.startsWith('<'))
    return `body looks like HTML, not markdown (starts with "${trimmed.slice(0, 30)}…")`;
  if (trimmed.length === 0) return 'body is empty';
  return null;
}

function expectHtmlBody(body) {
  const trimmed = body.trimStart();
  if (!trimmed.startsWith('<'))
    return `body does not look like HTML (starts with "${trimmed.slice(0, 30)}…")`;
  return null;
}

function expectBodyNotEmpty(body) {
  return body.trim().length > 0 ? null : 'body is empty';
}

// ---------------------------------------------------------------------------
// Test case definitions
// ---------------------------------------------------------------------------

function buildTests() {
  const tests = [];

  // Helper to add a test
  const add = (category, path, mode, assertions, { spotCheck, note } = {}) => {
    tests.push({ category, path, mode, assertions, spotCheck, note });
  };

  // ── 1. Content routes with markdown (happy path) ──────────────────────

  const contentRoutes = [
    { path: '/docs/introduction/branching', spotWord: 'Neon' },
    { path: '/postgresql/tutorial', spotWord: null },
    { path: '/guides/neon-sst', spotWord: null },
    { path: '/branching/introduction', spotWord: null },
    { path: '/programs/agents', spotWord: null },
    { path: '/use-cases/ai-agents', spotWord: null },
    { path: '/functions', spotWord: 'Long-running functions' },
    { path: '/ai-gateway', spotWord: 'Call the latest models' },
    // API reference — static MDX pages (no generator required)
    { path: '/docs/reference/api', spotWord: 'Neon API' },
    { path: '/docs/reference/api/get-started', spotWord: 'API key' },
    { path: '/docs/reference/api/key-concepts', spotWord: 'asynchronous' },
  ];

  for (const { path, spotWord } of contentRoutes) {
    add('Content route', path, 'browser', [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ]);

    add(
      'Content route',
      path,
      'accept-md',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectMarkdownBody(r.body),
        (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
        (r) => expectHeader(r.headers, 'x-llms-txt', '/docs/llms.txt'),
        (r) => expectHeader(r.headers, 'link', '/docs/llms.txt'),
        (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
        (r) => expectHeader(r.headers, 'cache-control', 'public'),
        (r) => expectHeader(r.headers, 'vary', 'Accept'),
        (r) => expectHeader(r.headers, 'vary', 'User-Agent'),
      ],
      { spotCheck: spotWord ? (r) => expectBodyContains(r.body, spotWord, true) : null }
    );

    add(
      'Content route',
      path,
      'agent-ua',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectMarkdownBody(r.body),
        (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
      ],
      { spotCheck: spotWord ? (r) => expectBodyContains(r.body, spotWord, true) : null }
    );

    for (const mode of ['agent-ua-html', 'agent-ua-html-only']) {
      add(
        'Content route',
        path,
        mode,
        [
          (r) => expectStatus(r.status, 200),
          (r) => expectContentType(r.contentType, 'text/html'),
          (r) => expectHtmlBody(r.body),
          (r) =>
            r.headers.get('x-content-source') === 'markdown'
              ? 'agent with Accept: text/html must get HTML'
              : null,
        ],
        { note: 'agent UA + Accept: text/html → HTML' }
      );
    }

    add('Content route', path, 'dot-md', [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ]);
  }

  // isAIAgentRequest alternate triggers (see ai-agent-detection.js)
  add(
    'Agent detection',
    '/docs/introduction/branching',
    'accept-plain',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { note: 'Accept: text/plain (prefersNonHtml)' }
  );

  add(
    'Agent detection',
    '/docs/introduction/branching',
    'accept-json',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { note: 'Accept: application/json without text/html' }
  );

  add(
    'Agent detection',
    '/docs/introduction/branching',
    'agent-axios',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { note: 'axios User-Agent (Claude Code)' }
  );

  add(
    'Agent detection',
    '/docs/introduction/branching.md',
    'agent-ua-html',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { note: '.md URL serves markdown even when Accept includes text/html' }
  );

  add(
    'Agent detection',
    '/docs/introduction/branching',
    'browser-any',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'control: browser UA + Accept: */* → HTML, so agent-ua markdown is UA-driven' }
  );

  add(
    'Agent detection',
    '/docs/introduction/branching',
    'agent-axios-html-only',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'axios User-Agent + Accept: text/html → HTML' }
  );

  // Explicit .md in URL + Accept: text/markdown (distinct from dot-md which uses HTML Accept)
  add(
    'Content route',
    '/docs/introduction/branching.md',
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'Neon', true), note: 'negotiated .md URL' }
  );

  // ── 2. Excluded index routes ──────────────────────────────────────────

  const excludedRoutes = [
    { path: '/guides', hasDotMd: true },
    { path: '/branching', hasDotMd: true },
  ];

  for (const { path, hasDotMd } of excludedRoutes) {
    add('Excluded route', path, 'browser', [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ]);

    add(
      'Excluded route',
      path,
      'accept-md',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/html'),
        (r) => expectHtmlBody(r.body),
      ],
      { note: 'should return HTML even for markdown Accept' }
    );

    add(
      'Excluded route',
      path,
      'agent-ua',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/html'),
        (r) => expectHtmlBody(r.body),
      ],
      { note: 'should return HTML even for AI agent' }
    );

    if (hasDotMd) {
      // /{route}.md serves the generated index file from public/md/{route}.md —
      // a listing of all pages in that route. Returns 200 markdown even though
      // /{route} (without .md) is excluded from middleware markdown serving.
      add(
        'Excluded route',
        path,
        'dot-md',
        [
          (r) => expectStatus(r.status, 200),
          (r) => expectContentType(r.contentType, 'text/markdown'),
          (r) => expectMarkdownBody(r.body),
          (r) => expectBodyContains(r.body, '/docs/llms.txt'),
        ],
        { note: 'hub index .md → generated index listing (200 markdown)' }
      );
    }
  }

  // ── 3. Custom markdown paths ──────────────────────────────────────────

  // /pricing — spot-check uses "Scale" (plan name on real page); "pricing" can appear on 404s via URL/title
  add('Custom path', '/pricing', 'browser', [
    (r) => expectStatus(r.status, 200),
    (r) => expectContentType(r.contentType, 'text/html'),
    (r) => expectHtmlBody(r.body),
  ]);

  add(
    'Custom path',
    '/pricing',
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'Scale', true) }
  );

  add(
    'Custom path',
    '/pricing',
    'agent-ua',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'Scale', true) }
  );

  add(
    'Custom path',
    '/pricing',
    'agent-ua-html',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'agent UA + Accept: text/html → HTML' }
  );

  // /pricing.md is a static file in public/ (served as text/markdown; not middleware-negotiated)
  add(
    'Custom path',
    '/pricing.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'Scale', true), note: 'static file in public/' }
  );

  // /docs/changelog
  add('Custom path', '/docs/changelog', 'browser', [
    (r) => expectStatus(r.status, 200),
    (r) => expectContentType(r.contentType, 'text/html'),
    (r) => expectHtmlBody(r.body),
  ]);

  add(
    'Custom path',
    '/docs/changelog',
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'changelog', true) }
  );

  add(
    'Custom path',
    '/docs/changelog',
    'agent-ua',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'changelog', true) }
  );

  add(
    'Custom path',
    '/docs/changelog',
    'agent-ua-html',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'agent UA + Accept: text/html → HTML' }
  );

  add(
    'Custom path',
    '/docs/changelog',
    'dot-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'changelog', true) }
  );

  // ── 4. Static doc prefixes (pass-through) ─────────────────────────────

  const staticMdPath = '/docs/ai/skills/neon-functions/references/sentry.md';

  // Static skill .md must serve as text/markdown and stay noindex. NOTE: on Vercel
  // *preview* deploys the platform auto-adds X-Robots-Tag: noindex to everything,
  // masking a regression — run these against production or localhost to trust the
  // noindex assertion.
  for (const mode of ['browser', 'accept-md', 'agent-ua']) {
    add(
      'Static .md',
      staticMdPath,
      mode,
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectBodyNotEmpty(r.body),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
      ],
      {
        spotCheck: (r) => expectBodyContains(r.body, 'neon', true),
        note: 'static file served as-is, noindex preserved',
      }
    );
  }

  // ── 5. 404 behavior ───────────────────────────────────────────────────

  const fake404Path = '/docs/non-existent-page-xyz-qa-test';

  add(
    '404 handling',
    fake404Path,
    'browser',
    [(r) => expectContentType(r.contentType, 'text/html'), (r) => expectHtmlBody(r.body)],
    { note: 'browser sees HTML 404 page' }
  );

  add('404 handling', fake404Path, 'accept-md', [
    (r) => expectStatus(r.status, 404),
    (r) => expectContentType(r.contentType, 'text/markdown'),
    (r) => expectBodyContains(r.body, 'Page Not Found'),
    (r) => expectBodyContains(r.body, '/docs/llms.txt'),
    (r) => expectBodyContains(r.body, '/docs/cli.md'),
    (r) => expectHeader(r.headers, 'x-content-source', 'agent-404'),
    (r) => expectHeader(r.headers, 'cache-control', /max-age=60/),
  ]);

  add('404 handling', fake404Path, 'agent-ua', [
    (r) => expectStatus(r.status, 404),
    (r) => expectContentType(r.contentType, 'text/markdown'),
    (r) => expectBodyContains(r.body, 'Page Not Found'),
    (r) => expectHeader(r.headers, 'x-content-source', 'agent-404'),
  ]);

  add(
    '404 handling',
    fake404Path,
    'agent-ua-html',
    [
      (r) => expectStatus(r.status, 404),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'agent UA + Accept: text/html sees HTML 404 page' }
  );

  add('404 handling', fake404Path, 'dot-md', [
    (r) => expectStatus(r.status, 404),
    (r) => expectContentType(r.contentType, 'text/markdown'),
    (r) => expectBodyContains(r.body, 'Page Not Found'),
    (r) => expectHeader(r.headers, 'x-content-source', 'md-404'),
  ]);

  // ── 6. llms.txt files ─────────────────────────────────────────────────

  add(
    'LLMs txt',
    '/docs/llms.txt',
    'browser',
    [(r) => expectStatus(r.status, 200), (r) => expectBodyNotEmpty(r.body)],
    { spotCheck: (r) => expectBodyContains(r.body, 'neon', true) }
  );

  // Root /llms.txt (rewrite to /docs/llms.txt) must link the agent feedback page
  // and the /guides.md listing of community guides.
  add(
    'LLMs txt',
    '/llms.txt',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectBodyContains(r.body, 'https://neon.com/feedback.md'),
      (r) => expectBodyContains(r.body, 'https://neon.com/guides.md'),
    ],
    { note: 'Common tasks links /feedback.md; Additional Resources links /guides.md' }
  );

  add(
    'LLMs txt',
    '/docs/llms-full.txt',
    'browser',
    [(r) => expectStatus(r.status, 200), (r) => expectBodyNotEmpty(r.body)],
    { spotCheck: (r) => expectBodyContains(r.body, 'neon', true) }
  );

  add(
    'API reference index (.md)',
    '/docs/reference/api.md',
    'browser',
    [(r) => expectStatus(r.status, 200), (r) => expectBodyNotEmpty(r.body)],
    {
      spotCheck: (r) => expectBodyContains(r.body, 'Base URL', true),
      note: 'generated by generate-api-ref.mjs — must contain endpoint listing',
    }
  );

  add(
    'API reference endpoint index alias (.md)',
    '/docs/reference/api/reference.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectBodyNotEmpty(r.body),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, 'Base URL', true),
      note: 'searchable HTML endpoint index aliases to the canonical generated API markdown',
    }
  );

  add(
    'Legacy API reference alias (.md)',
    '/docs/reference/api-reference.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectBodyNotEmpty(r.body),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, 'Base URL', true),
      note: 'legacy hand-maintained API reference path aliases to the generated API markdown',
    }
  );

  add(
    'CLI reference (.md)',
    '/docs/cli.md',
    'browser',
    [(r) => expectStatus(r.status, 200), (r) => expectBodyNotEmpty(r.body)],
    {
      spotCheck: (r) => expectBodyContains(r.body, 'neonctl', true),
      note: 'Neon CLI reference markdown',
    }
  );

  // ── 7. RSS exclusion ──────────────────────────────────────────────────

  add(
    'RSS exclusion',
    '/guides/rss.xml',
    'agent-ua',
    [
      (r) => {
        if (r.contentType && r.contentType.includes('text/markdown'))
          return 'served markdown for RSS feed';
        return null;
      },
    ],
    { note: 'should NOT serve markdown' }
  );

  // ── 8. Homepage (index.md) — negotiated markdown for agents, HTML for browsers ──
  // getMarkdownPath maps '', 'home', 'index.md' → /index.md (src/utils/ai-agent-detection.js).
  // The hand-written public/index.md is served to agents at / and /home; browsers get the
  // marketing homepage HTML. Not the docs markdown pipeline, but it sets x-content-source: markdown.

  // Browser: the HTML homepage, never index.md markdown.
  add(
    'Homepage',
    '/',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
      (r) =>
        r.headers.get('x-content-source') === 'markdown'
          ? 'browser must not get markdown at /'
          : null,
    ],
    { note: 'browser gets the HTML homepage, not index.md' }
  );

  add(
    'Homepage',
    '/',
    'agent-ua-html',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
      (r) =>
        r.headers.get('x-content-source') === 'markdown'
          ? 'agent with Accept: text/html must not get markdown at /'
          : null,
    ],
    { note: 'agent UA + Accept: text/html gets the HTML homepage' }
  );

  // Agents (Accept: markdown or agent UA) and the /home alias: serve public/index.md.
  for (const [homePath, homeMode] of [
    ['/', 'accept-md'],
    ['/', 'agent-ua'],
    ['/home', 'accept-md'],
    ['/home', 'agent-ua'],
  ]) {
    add(
      'Homepage',
      homePath,
      homeMode,
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectMarkdownBody(r.body),
        (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
        (r) => expectHeader(r.headers, 'vary', 'Accept'),
      ],
      {
        spotCheck: (r) => expectBodyContains(r.body, 'Neon', true),
        note: 'agent / markdown client gets public/index.md',
      }
    );
  }

  // /index.md is a real static file in public/ (served as text/markdown, no agent detection).
  add(
    'Homepage',
    '/index.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    { spotCheck: (r) => expectBodyContains(r.body, 'Neon', true), note: 'static file in public/' }
  );

  // ── 8b. Other non-content routes ──────────────────────────────────────

  const nonContentRoutes = ['/about'];

  for (const path of nonContentRoutes) {
    add(
      'Non-content route',
      path,
      'accept-md',
      [
        (r) => {
          const src = r.headers.get('x-content-source');
          if (src === 'markdown') return 'non-content route returned x-content-source: markdown';
          return null;
        },
      ],
      { note: 'should not serve markdown' }
    );

    add(
      'Non-content route',
      path,
      'agent-ua',
      [
        (r) => {
          const src = r.headers.get('x-content-source');
          if (src === 'markdown') return 'non-content route returned x-content-source: markdown';
          return null;
        },
      ],
      { note: 'should not serve markdown' }
    );
  }

  // ── 9b-blog. Blog markdown serving ──────────────────────────────────────────
  // /blog is content-negotiated: agents get blog/llms.txt index; browsers get HTML.
  // /blog/[slug].md is served from CDN for all requesters (no agent detection needed).
  // /blog/[slug] without .md always serves HTML — the middleware matcher does NOT catch
  // bare blog slugs even with Accept: text/markdown. This is intentional; adding the
  // matcher would add overhead to every blog page load.

  // blog index: agent UA gets markdown
  add(
    'Blog index (agent UA)',
    '/blog',
    'agent-ua',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => {
        if (!r.body.includes('# Neon Blog')) return 'body missing "# Neon Blog" heading';
        return null;
      },
    ],
    { note: 'agent UA should get blog/llms.txt content' }
  );

  add(
    'Blog index (agent UA)',
    '/blog',
    'agent-ua-html',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'agent UA + Accept: text/html gets the HTML blog index' }
  );

  // blog index: Accept: text/markdown gets markdown
  add(
    'Blog index (Accept: markdown)',
    '/blog',
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => {
        if (!r.body.includes('# Neon Blog')) return 'body missing "# Neon Blog" heading';
        return null;
      },
    ],
    { note: 'Accept: text/markdown should get blog index markdown' }
  );

  // blog index: browser gets HTML
  add(
    'Blog index (browser)',
    '/blog',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'browser must get HTML, not blog markdown index' }
  );

  // blog/llms.txt: static route handler serves text/plain index
  add(
    'Blog llms.txt',
    '/blog/llms.txt',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/plain'),
      (r) => {
        if (!r.body.includes('# Neon Blog')) return 'body missing "# Neon Blog" heading';
        return null;
      },
      (r) => {
        if (!r.body.includes('](') || !r.body.includes('/blog/'))
          return 'body missing blog post links';
        return null;
      },
    ],
    { note: 'static route handler serves blog post index as text/plain' }
  );

  // blog.md rewrite → blog/llms.txt
  add(
    'Blog .md rewrite',
    '/blog.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => {
        if (r.contentType.includes('text/html'))
          return `expected non-HTML content type, got ${r.contentType}`;
        return null;
      },
      (r) => {
        if (!r.body.includes('# Neon Blog')) return 'body missing "# Neon Blog" heading';
        return null;
      },
    ],
    { note: '/blog.md must rewrite to /blog/llms.txt content, not HTML' }
  );

  // individual post .md: served from CDN
  add(
    'Blog post .md (exists)',
    '/blog/slop-fork-neon.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => {
        const src = r.headers.get('x-content-source');
        if (src !== 'markdown') return `expected x-content-source: markdown, got ${src}`;
        return null;
      },
      (r) => {
        if (!r.body.includes('Slop Fork') && !r.body.includes('slop-fork-neon'))
          return 'body does not appear to be the expected blog post';
        return null;
      },
    ],
    { note: 'CDN-fetched blog post markdown with content verification' }
  );

  // individual post .md: 404 for nonexistent slug
  add(
    'Blog post .md (404)',
    '/blog/nonexistent-slug-xyz-does-not-exist.md',
    'browser',
    [
      (r) => expectStatus(r.status, 404),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => {
        if (!r.body.includes('# Page Not Found')) return 'body missing "# Page Not Found" heading';
        return null;
      },
      (r) => {
        if (!r.body.includes('/blog/llms.txt')) return 'body missing link to /blog/llms.txt';
        return null;
      },
      (r) => {
        if (!r.body.includes('Neon Blog')) return 'body missing "Neon Blog" context';
        return null;
      },
    ],
    { note: 'missing blog .md must return 404 text/markdown with blog index link' }
  );

  // PITFALL: bare slug with Accept: text/markdown → HTML (or 404), NOT markdown.
  // The middleware matcher only covers /blog/:slug.md (literal .md suffix).
  // /blog/[slug] never hits the blog .md handler regardless of Accept header.
  // (Blog pages 404 locally since blog is hosted separately; on Vercel they return 200 HTML.)
  add(
    'Blog post bare slug (Accept: markdown) — pitfall',
    '/blog/slop-fork-neon',
    'accept-md',
    [
      (r) => {
        if (r.status !== 200 && r.status !== 404)
          return `unexpected status ${r.status} — expected 200 (HTML) or 404`;
        return null;
      },
      (r) => {
        const src = r.headers.get('x-content-source');
        if (src === 'markdown')
          return 'bare blog slug must not return markdown — use /blog/[slug].md';
        return null;
      },
      (r) => {
        if (r.contentType.includes('text/markdown'))
          return 'bare blog slug must not serve text/markdown — use .md suffix';
        return null;
      },
    ],
    {
      note: 'pitfall: Accept: text/markdown on bare slug gets HTML/404; use /blog/[slug].md instead',
    }
  );

  // PITFALL: agent UA on bare slug → HTML (or 404), NOT markdown.
  // Same reason: /blog/[slug] not in matcher, so middleware blog handler never fires.
  add(
    'Blog post bare slug (agent UA) — pitfall',
    '/blog/slop-fork-neon',
    'agent-ua',
    [
      (r) => {
        if (r.status !== 200 && r.status !== 404)
          return `unexpected status ${r.status} — expected 200 (HTML) or 404`;
        return null;
      },
      (r) => {
        const src = r.headers.get('x-content-source');
        if (src === 'markdown')
          return 'bare blog slug must not return markdown — agent should use /blog/[slug].md';
        return null;
      },
      (r) => {
        if (r.contentType.includes('text/markdown'))
          return 'bare blog slug must not serve text/markdown — use .md suffix';
        return null;
      },
    ],
    { note: 'pitfall: agent UA on bare slug gets HTML/404; agents must request /blog/[slug].md' }
  );

  // A post published after the blog moved into this repo. The pinned slug above
  // is an older post that proves the mechanism; this proves recent posts are
  // served too (catches a source that only leaves new posts 404ing). Update the
  // slug if this post is removed.
  add(
    'Blog post .md (recent)',
    '/blog/inside-lubots-database-per-tenant-architecture.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    { note: 'recent post (published after the blog moved in-repo)' }
  );

  // ── 9b. Non-docs marketing page (stays HTML for agents / Accept: markdown)
  // Tests that middleware does not serve markdown for pages outside CONTENT_ROUTES.

  const nonDocsPath = '/about-us';

  add(
    'Non-docs page',
    nonDocsPath,
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
    ],
    { note: 'marketing page, not a content route' }
  );

  add(
    'Non-docs page',
    nonDocsPath,
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
      (r) => {
        const src = r.headers.get('x-content-source');
        if (src === 'markdown') return 'non-docs page returned x-content-source: markdown';
        return null;
      },
    ],
    { note: 'Accept: markdown must not serve docs markdown' }
  );

  add(
    'Non-docs page',
    nonDocsPath,
    'agent-ua',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/html'),
      (r) => expectHtmlBody(r.body),
      (r) => {
        const src = r.headers.get('x-content-source');
        if (src === 'markdown') return 'non-docs page returned x-content-source: markdown';
        return null;
      },
    ],
    { note: 'AI UA must not get docs markdown' }
  );

  // ── 9c. Hub index .md files — generated by generateRouteIndex at postbuild ──
  // These serve a listing of all pages in that route (requires --generate or postbuild).

  const hubIndexRoutes = [
    { path: '/faqs.md', spotWord: 'FAQs' },
    { path: '/programs.md', spotWord: 'Programs' },
    { path: '/branching.md', spotWord: 'Branching' },
    { path: '/guides.md', spotWord: 'Guides' },
    { path: '/postgresql.md', spotWord: 'PostgreSQL' },
  ];

  for (const { path, spotWord } of hubIndexRoutes) {
    // dot-md (browser UA): served as static file via beforeFiles rewrite
    add(
      'Hub index .md',
      path,
      'browser',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectMarkdownBody(r.body),
        (r) => expectBodyContains(r.body, '/docs/llms.txt'),
      ],
      { spotCheck: (r) => expectBodyContains(r.body, spotWord, true), note: 'static index listing' }
    );

    // agent-ua: middleware fetches /md/{route}.md and serves it
    add(
      'Hub index .md',
      path,
      'agent-ua',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectMarkdownBody(r.body),
      ],
      {
        spotCheck: (r) => expectBodyContains(r.body, spotWord, true),
        note: 'agent gets index listing',
      }
    );
  }

  // ── 9d. /docs.md — aliased to the canonical curated index (llms.txt), not a
  // generated page-listing. Both the static rewrite (beforeFiles) and middleware
  // (CUSTOM_MARKDOWN_PATHS) resolve it to /docs/llms.txt.

  add(
    'Docs index .md',
    '/docs.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, '# Neon Postgres', true),
      note: 'aliased to /docs/llms.txt',
    }
  );

  add(
    'Docs index .md',
    '/docs.md',
    'agent-ua',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, '# Neon Postgres', true),
      note: 'agent gets llms.txt content',
    }
  );

  // ── 9d-2. /feedback.md — agent feedback discovery URL, aliased to the Send feedback
  // docs page mirror. Both the static rewrite (beforeFiles) and middleware
  // (CUSTOM_MARKDOWN_PATHS) resolve it to /md/docs/introduction/feedback.md.
  // Bare /feedback is a redirectFrom redirect to the docs page.

  add(
    'Feedback .md',
    '/feedback.md',
    'browser',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, '## Where to send it'),
      note: 'aliased to the /docs/introduction/feedback mirror',
    }
  );

  add(
    'Feedback .md',
    '/feedback.md',
    'agent-ua',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, '## Where to send it'),
      note: 'agent gets the Send feedback page markdown',
    }
  );

  for (const mode of ['browser', 'agent-ua']) {
    add(
      'Feedback .md',
      '/feedback',
      mode,
      [
        (r) => expectStatus(r.status, 308),
        (r) => expectHeader(r.headers, 'location', '/docs/introduction/feedback'),
      ],
      { note: 'redirectFrom → /docs/introduction/feedback' }
    );
  }

  // ── 9e. Bare /docs — content-negotiated by the middleware (src/proxy.js).
  // /docs is the docs front page (src/app/(docs)/docs/page.jsx): agents / non-HTML
  // Accept get llms.txt; browsers get the page. Vary isn't asserted on the HTML
  // response: Next replaces the proxy's Vary for app-router pages, the same as on
  // every other content route.

  for (const [mode, note] of [
    ['browser', 'browser → docs front page'],
    ['browser-any', 'browser UA + Accept: */* → docs front page'],
    ['agent-ua-html', 'agent UA + Accept: text/html → docs front page, like a browser'],
    ['agent-ua-html-only', 'agent UA + bare Accept: text/html → docs front page, like a browser'],
  ]) {
    add(
      'Bare /docs',
      '/docs',
      mode,
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/html'),
        (r) => expectHtmlBody(r.body),
      ],
      { note }
    );
  }

  // The former docs home (content/docs/introduction.md) was retired; its page and
  // markdown copy redirect to the /docs front page and its markdown form.
  add(
    'Retired docs home',
    '/docs/introduction',
    'browser',
    [
      (r) => expectStatus(r.status, 308),
      (r) => expectHeader(r.headers, 'location', /^(https?:\/\/[^/]+)?\/docs$/),
    ],
    { note: 'old docs home → 308 to /docs' }
  );

  add(
    'Retired docs home',
    '/docs/introduction.md',
    'agent-ua',
    [
      (r) => expectStatus(r.status, 308),
      (r) => expectHeader(r.headers, 'location', /^(https?:\/\/[^/]+)?\/docs\.md$/),
    ],
    { note: 'old docs home markdown → 308 to /docs.md (the curated llms.txt index)' }
  );

  // Markdown-negotiated requests all resolve to /docs/llms.txt with the doc headers.
  // Each mode exercises a different branch of isAIAgentRequest():
  //   accept-md   → Accept: text/markdown
  //   accept-plain→ prefersNonHtml (no text/html in Accept)
  //   agent-ua    → known agent User-Agent (Claude) with Accept: */*
  //   agent-axios → HTTP-client User-Agent (axios) with Accept: */*
  for (const mode of ['accept-md', 'accept-plain', 'agent-ua', 'agent-axios']) {
    add(
      'Bare /docs',
      '/docs',
      mode,
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectMarkdownBody(r.body),
        (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
        (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
        (r) => expectHeader(r.headers, 'vary', 'Accept'),
      ],
      {
        spotCheck: (r) => expectBodyContains(r.body, '# Neon Postgres', true),
        note: 'markdown client → /docs/llms.txt content',
      }
    );
  }

  // ── 9. Individual changelog entry (file must exist under public/md/changelog/ — run --generate)
  // ---------------------------------------------------------------------------

  add('Changelog entry', '/docs/changelog/2026-04-03', 'accept-md', [
    (r) => expectStatus(r.status, 200),
    (r) => expectContentType(r.contentType, 'text/markdown'),
    (r) => expectMarkdownBody(r.body),
    (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
  ]);

  add('Changelog entry', '/docs/changelog/2026-04-03', 'dot-md', [
    (r) => expectStatus(r.status, 200),
    (r) => expectContentType(r.contentType, 'text/markdown'),
    (r) => expectMarkdownBody(r.body),
  ]);

  // ── 9f. API reference generated pages (require npm run generate:api-ref first) ──
  // Tag overview and operation pages are generated at build/dev time and are not committed.
  // These tests will 404 locally unless the generator has run (npm run generate:api-ref or npm run dev).

  add(
    'API ref tag page',
    '/docs/reference/api/branches',
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, 'branch', true),
      note: 'requires npm run generate:api-ref',
    }
  );

  add(
    'API ref operation page',
    '/docs/reference/api/branches/list-project-branches',
    'accept-md',
    [
      (r) => expectStatus(r.status, 200),
      (r) => expectContentType(r.contentType, 'text/markdown'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectHeader(r.headers, 'x-content-source', 'markdown'),
    ],
    {
      spotCheck: (r) => expectBodyContains(r.body, 'project_id', true),
      note: 'requires npm run generate:api-ref',
    }
  );

  // ── 10. Content route doc headers on HTML responses ───────────────────

  add(
    'Doc headers on HTML',
    '/docs/introduction/branching',
    'browser',
    [(r) => expectHeader(r.headers, 'x-llms-txt', '/docs/llms.txt')],
    { note: 'HTML content routes should still have X-LLMs-Txt' }
  );

  // ── 11. redirectFrom for .md URLs ─────────────────────────────────────
  // A moved doc's .md URL must 308 to the target .md, matching the HTML redirect
  // (see src/proxy.js). /docs/cli/auth is a redirectFrom of content/docs/cli/login.md.

  add(
    'redirectFrom .md',
    '/docs/cli/auth.md',
    'browser',
    [
      (r) => expectStatus(r.status, 308),
      (r) => expectHeader(r.headers, 'location', '/docs/cli/login.md'),
    ],
    { note: 'redirectFrom source .md → 308 to target .md' }
  );

  // The HTML counterpart should still redirect (sanity check that the .md
  // variant did not displace the original redirect).
  add(
    'redirectFrom HTML',
    '/docs/cli/auth',
    'browser',
    [
      (r) => expectStatus(r.status, 308),
      (r) => expectHeader(r.headers, 'location', '/docs/cli/login'),
    ],
    { note: 'redirectFrom source → 308 to target' }
  );

  // ── 12. Retired neon-postgres skill reference URLs ────────────────────
  // The references/ directory was removed by the upstream skills 1:1 sync
  // (#5309); SKILL.md was repointed at the consolidated docs pages (#4666). The
  // middleware (src/proxy.js SKILL_REFERENCE_REDIRECTS) 308s the old URLs to
  // those pages so tools with cached links don't 404.

  add(
    'Skill reference redirect',
    '/docs/ai/skills/neon-postgres/references/branching.md',
    'browser',
    [
      (r) => expectStatus(r.status, 308),
      (r) => expectHeader(r.headers, 'location', '/docs/introduction/branching.md'),
    ],
    { note: 'retired skill reference .md → 308 to consolidated docs page' }
  );

  // ── 13. Missing .md → markdown 404 (static manifest, src/proxy.js) ─────
  // Any .md with no generated /md sibling that isn't a real static file returns a
  // markdown 404 instead of the HTML 404 — site-wide, including out-of-namespace
  // paths. Browser mode proves the invariant holds regardless of User-Agent.

  const missingMdCases = [
    ['out-of-namespace path', '/foo/bar-does-not-exist-qa.md'],
    ['deep out-of-namespace path', '/foo/bar/baz-does-not-exist-qa.md'],
    ['missing skill reference', '/docs/ai/skills/neon-postgres/references/does-not-exist-qa.md'],
    // Unknown skill via a discovery alias → markdown 404 (rewrite target missing).
    ['unknown skill alias', '/.well-known/agent-skills/does-not-exist-qa/SKILL.md'],
  ];

  for (const [label, path] of missingMdCases) {
    add(
      'Missing .md → markdown 404',
      path,
      'browser',
      [
        (r) => expectStatus(r.status, 404),
        (r) => expectContentType(r.contentType, 'text/markdown'),
        (r) => expectBodyContains(r.body, 'Page Not Found'),
        (r) => expectHeader(r.headers, 'x-content-source', 'agent-404'),
        (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
      ],
      { note: label }
    );
  }

  // Skill-discovery aliases have no physical file at the request path — they are
  // served only by next.config rewrites to a real SKILL.md. The proxy must pass
  // them through (not 404), or agent discovery breaks. Regression guard for the
  // matcher broadening.
  const skillDiscoveryAliases = [
    ['/skill.md alias', '/skill.md'],
    ['.well-known agent-skills alias', '/.well-known/agent-skills/neon-postgres/SKILL.md'],
    ['docs .well-known alias', '/docs/.well-known/agent-skills/neon-postgres/SKILL.md'],
  ];

  for (const [label, path] of skillDiscoveryAliases) {
    add(
      'Skill-discovery alias (rewrite-backed)',
      path,
      'browser',
      [
        (r) => expectStatus(r.status, 200),
        (r) => expectBodyNotEmpty(r.body),
        (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
        // Must NOT be the markdown 404 body.
        (r) =>
          r.body.includes('# Page Not Found')
            ? 'served the markdown 404 instead of SKILL.md'
            : null,
      ],
      { spotCheck: (r) => expectBodyContains(r.body, 'neon', true), note: label }
    );
  }

  for (const path of [
    '/.well-known/agent-skills/neon-postgres/references/roles.md',
    '/references/roles.md',
    '/docs/references/roles.md',
  ]) {
    add('Skill-discovery alias (Postgres roles reference)', path, 'browser', [
      (r) => expectStatus(r.status, 200),
      (r) => expectHeader(r.headers, 'x-robots-tag', 'noindex'),
      (r) => expectMarkdownBody(r.body),
      (r) => expectBodyContains(r.body, '# Roles and privileges on Neon'),
    ]);
  }

  return tests;
}

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

async function fetchWithRedirectCheck(url, headers) {
  const res = await fetch(url, {
    headers,
    redirect: 'manual',
  });
  const body = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    contentType: res.headers.get('content-type') || '',
    body,
  };
}

function resolveUrl(basePath, mode) {
  if (mode === 'dot-md') {
    const clean = basePath.replace(/\/$/, '');
    return clean.endsWith('.md') ? clean : `${clean}.md`;
  }
  return basePath;
}

function formatLabel(test) {
  return `${test.category} ${test.path} (${test.mode})`;
}

async function runTests() {
  const allTests = buildTests();
  const filtered = FILTER
    ? allTests.filter((t) => formatLabel(t).toLowerCase().includes(FILTER.toLowerCase()))
    : allTests;

  if (filtered.length === 0) {
    console.error(`No tests match filter "${FILTER}"`);
    process.exit(1);
  }

  console.log(`\nMarkdown URL QA — ${BASE_URL}`);
  console.log(`Running ${filtered.length} tests${FILTER ? ` (filter: "${FILTER}")` : ''}…\n`);

  const results = [];
  let passed = 0;
  let failed = 0;

  for (const test of filtered) {
    const label = formatLabel(test);
    const url = `${BASE_URL.replace(/\/$/, '')}${resolveUrl(test.path, test.mode)}`;
    const hdrs = modes[test.mode] || modes.browser;

    let result;
    try {
      result = await fetchWithRedirectCheck(url, hdrs);
    } catch (err) {
      const msg = `fetch error: ${err.message}`;
      failed++;
      results.push({ label, pass: false, errors: [msg], url, note: test.note });
      console.log(`  \x1b[31m✗\x1b[0m ${label}`);
      if (VERBOSE) console.log(`    ${msg}\n    URL: ${url}`);
      continue;
    }

    const errors = [];

    for (const assertion of test.assertions) {
      const err = assertion(result);
      if (err) errors.push(err);
    }

    if (test.spotCheck) {
      const spotErr = test.spotCheck(result);
      if (spotErr) errors.push(`[spot-check] ${spotErr}`);
    }

    if (errors.length === 0) {
      passed++;
      results.push({ label, pass: true, url, note: test.note });
      console.log(`  \x1b[32m✓\x1b[0m ${label}`);
    } else {
      failed++;
      results.push({
        label,
        pass: false,
        errors,
        url,
        note: test.note,
        status: result.status,
        contentType: result.contentType,
      });
      console.log(`  \x1b[31m✗\x1b[0m ${label}`);
      if (VERBOSE || !JSON_OUTPUT) {
        for (const e of errors) console.log(`    → ${e}`);
        if (VERBOSE) {
          console.log(`    URL: ${url}`);
          console.log(`    Status: ${result.status}  Content-Type: ${result.contentType}`);
          console.log(
            `    Body preview: ${result.body.trimStart().slice(0, 120).replace(/\n/g, '\\n')}…`
          );
        }
      }
    }

    // Small delay between requests
    await new Promise((r) => setTimeout(r, 50));
  }

  // ── Summary ─────────────────────────────────────────────────────────

  console.log('\n' + '─'.repeat(60));
  console.log(
    `Results: \x1b[32m${passed} passed\x1b[0m, \x1b[${failed > 0 ? '31' : '32'}m${failed} failed\x1b[0m, ${passed + failed} total`
  );

  if (failed > 0) {
    console.log('\nFailed tests:');
    for (const r of results.filter((r) => !r.pass)) {
      console.log(`  \x1b[31m✗\x1b[0m ${r.label}`);
      for (const e of r.errors) console.log(`    → ${e}`);
    }
  }

  if (JSON_OUTPUT) {
    console.log(
      '\n' +
        JSON.stringify(
          { baseUrl: BASE_URL, passed, failed, total: passed + failed, results },
          null,
          2
        )
    );
  }

  console.log('');
  process.exit(failed > 0 ? 1 : 0);
}

async function main() {
  if (cli.generate) {
    runAssetGenerators();
  }
  await runTests();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(2);
});
