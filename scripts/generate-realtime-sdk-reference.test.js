import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import sharedMdxComponents from '../content/docs/shared-content/index.js';
import {
  addNavigationContext,
  buildNavigationMap,
  processFile,
} from '../src/scripts/process-md-for-llms.js';

import {
  MODULE_PAGE_BASE,
  REPO_ROOT,
  assignExportsToPages,
  buildSymbolIndex,
  declarationSignature,
  declaredAnchorIds,
  generatePages,
  kindLabel,
  inheritedNote,
  modulePageSlug,
  pruneInheritedExternalStatics,
  readManifest,
  referencePartials,
  renderModulePartial,
  renderType,
  slugify,
  symbolHref,
} from './generate-realtime-sdk-reference.mjs';

const EXPECTED_PATHS = [
  'content/docs/shared-content/realtime-sdk-backend.md',
  'content/docs/shared-content/realtime-sdk-client.md',
  'content/docs/shared-content/realtime-sdk-client-types.md',
  'content/docs/shared-content/realtime-sdk-react.md',
  'content/docs/shared-content/realtime-sdk-tanstack-db.md',
  'content/docs/shared-content/realtime-sdk-drizzle.md',
  'content/docs/shared-content/realtime-sdk-drizzle-client.md',
  'content/docs/shared-content/realtime-sdk-kysely.md',
];

const artifact = JSON.parse(
  readFileSync(resolve(REPO_ROOT, 'vendor/realtime/sdk-docs.json'), 'utf8')
);

const moduleByName = new Map(artifact.children.map((module) => [module.name, module]));

// Every partial in manifest order, split modules included, and the partial paths of a module.
const PARTIALS = referencePartials(readManifest());
const PARTIAL_MODULES = ['Backend', 'Client', 'React', 'TanStack DB', 'Drizzle'];
function partialPaths(moduleName) {
  return PARTIALS.filter((partial) => partial.moduleName === moduleName).map(
    (partial) => `content/docs/shared-content/realtime-sdk-${partial.partialSlug}.md`
  );
}

// Export names in the generated order: functions first, then types.
const KIND_FUNCTION = 64;
function exportOrder(module) {
  const byId = new Map((module.children ?? []).map((child) => [child.id, child]));
  const functions = [];
  const types = [];
  for (const group of module.groups ?? []) {
    if (group.title === 'Documents') continue;
    for (const id of group.children ?? []) {
      const child = byId.get(id);
      if (!child) continue;
      if (child.kind === KIND_FUNCTION) {
        functions.push(child.name);
      } else {
        types.push(child.name);
      }
    }
  }
  return [...functions, ...types];
}

// Heading text with the explicit `(#id)` anchor suffix removed.
function stripAnchor(text) {
  return text.replace(/\s*\(#[^)]+\)$/, '');
}

function headings(markdown, level) {
  const prefix = `${'#'.repeat(level)} `;
  return markdown
    .split('\n')
    .filter((line) => line.startsWith(prefix))
    .map((line) => stripAnchor(line.slice(prefix.length).trim()));
}

function fencedBodies(markdown) {
  return [...markdown.matchAll(/^```[a-z]*\n([\s\S]*?)^```$/gm)].map((match) => match[1]);
}

function exampleBodies(node, found = []) {
  if (Array.isArray(node)) {
    node.forEach((child) => exampleBodies(child, found));
    return found;
  }
  if (!node || typeof node !== 'object') return found;
  for (const tag of node.blockTags ?? []) {
    if (tag.tag !== '@example') continue;
    for (const part of tag.content ?? []) {
      const body = part.text.replace(/^```[a-z]*\n/, '').replace(/\n```$/, '');
      found.push(body);
    }
  }
  for (const value of Object.values(node)) {
    if (value && typeof value === 'object') exampleBodies(value, found);
  }
  return found;
}

// The export headings of one partial, the h3s after its Symbols table.
function exportHeadings(markdown) {
  return headings(markdown, 3).filter((heading) => heading !== 'Symbols');
}

// Each partial keeps the module's export order, and together the partials carry every export once.
function checkPartialOrder(moduleName, partialMarkdowns) {
  const order = exportOrder(moduleByName.get(moduleName));
  const all = [];
  for (const markdown of partialMarkdowns) {
    const names = exportHeadings(markdown);
    const positions = names.map((name) => order.indexOf(name));
    expect(positions, `${moduleName}: ${names.join(', ')}`).toEqual(
      [...positions].sort((a, b) => a - b)
    );
    all.push(...names);
  }
  expect([...all].sort()).toEqual([...order].sort());
}

describe('generateRealtimeSdkReference', () => {
  let pages;
  let byPath;

  beforeAll(async () => {
    pages = await generatePages();
    byPath = new Map(pages.map((page) => [page.path, page.contents]));
  });

  it('emits exactly the expected paths, in module order', () => {
    expect(pages.map((page) => page.path)).toEqual(EXPECTED_PATHS);
  });

  it('gives every partial no frontmatter and starts with the import specifier', () => {
    for (const [modulePath, contents] of byPath) {
      // The banner is now removed from the partial body to avoid appearing multiple
      // times on the rendered SDK reference page. The maintenance note is in the generator.
      expect(contents.startsWith('**Import specifier**'), modulePath).toBe(true);
      expect(/^---\n/.test(contents), modulePath).toBe(false);
    }
  });

  it('never writes an h1 or h2 in any partial', () => {
    for (const contents of byPath.values()) {
      expect(headings(contents, 1)).toEqual([]);
      expect(headings(contents, 2)).toEqual([]);
    }
  });

  it('orders every partial with functions first, then types and interfaces', () => {
    for (const moduleName of PARTIAL_MODULES) {
      const modulePaths = partialPaths(moduleName);
      for (const modulePath of modulePaths) {
        // The "Symbols" heading is the first generated h3 of every partial
        expect(headings(byPath.get(modulePath), 3)[0], modulePath).toBe('Symbols');
      }
      // Across a split module's partials, every export appears once, each partial in module order
      checkPartialOrder(
        moduleName,
        modulePaths.map((modulePath) => byPath.get(modulePath))
      );
    }
  });

  it('renames the destructured parameter TypeDoc calls __namedParameters', () => {
    for (const [modulePath, contents] of byPath) {
      expect(contents.includes('__namedParameters'), modulePath).toBe(false);
    }
    expect(byPath.get('content/docs/shared-content/realtime-sdk-react.md')).toContain(
      'props: RealtimeProviderProps'
    );
  });

  it('renders the useLiveQuery options default', () => {
    expect(byPath.get('content/docs/shared-content/realtime-sdk-react.md')).toContain(
      'options: UseLiveQueryOptions<NoInferCompat<Row>> = {}'
    );
  });

  it('puts every @example body inside a fenced block', () => {
    let total = 0;
    for (const moduleName of PARTIAL_MODULES) {
      const modulePaths = partialPaths(moduleName);
      const fences = modulePaths.flatMap((modulePath) => fencedBodies(byPath.get(modulePath)));
      for (const body of exampleBodies(moduleByName.get(moduleName))) {
        total += 1;
        expect(
          fences.some((fence) => fence.includes(body)),
          `${moduleName}: ${body.split('\n')[0]}`
        ).toBe(true);
      }
    }
    expect(total).toBeGreaterThan(0);
  });

  it('is byte-identical across runs', async () => {
    const again = await generatePages();
    expect(again.map((page) => `${page.path}\n${page.contents}`)).toEqual(
      pages.map((page) => `${page.path}\n${page.contents}`)
    );
  });
});

// ---------------------------------------------------------------------------
// Deterministic anchor ids
// ---------------------------------------------------------------------------

// Every `](#id)` target written on the page, ignoring cross-page links.
function downPageLinks(markdown) {
  return [...markdown.matchAll(/\]\(#([^)]+)\)/g)].map((match) => match[1]);
}

describe('anchor ids', () => {
  let byPath;

  beforeAll(async () => {
    byPath = new Map((await generatePages()).map((page) => [page.path, page.contents]));
  });

  it('declares an explicit anchor id on every heading it emits', () => {
    for (const [modulePath, contents] of byPath) {
      const undeclared = contents
        .split('\n')
        .filter((line) => /^#{3,5} /.test(line))
        .filter((line) => !/ \(#[a-z0-9-]+\)$/.test(line));
      expect(undeclared, modulePath).toEqual([]);
    }
  });

  it('resolves every down-page link to an id the same partial declares', () => {
    for (const [modulePath, contents] of byPath) {
      const declared = new Set(declaredAnchorIds(contents));
      for (const target of downPageLinks(contents)) {
        expect(declared.has(target), `${modulePath}: #${target}`).toBe(true);
      }
    }
  });

  it('keeps every declared anchor id unique across all partials', () => {
    const allIds = [];
    for (const contents of byPath.values()) {
      allIds.push(...declaredAnchorIds(contents));
    }
    expect(allIds.length).toBeGreaterThan(0);
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('prefixes every export anchor id with its module slug', () => {
    const client = byPath.get('content/docs/shared-content/realtime-sdk-client.md');
    const types = byPath.get('content/docs/shared-content/realtime-sdk-client-types.md');
    for (const name of ['RealtimeClient', 'createRealtimeClient']) {
      expect(client, name).toContain(`### ${name} (#client-${slugify(name)})`);
      expect(client, name).toContain(`](#client-${slugify(name)})`);
    }
    expect(types, 'LiveQueryState').toContain('### LiveQueryState (#client-livequerystate)');
    expect(types).toContain(
      '#### MaterializedLiveQuerySubscription.onChange (#client-materializedlivequerysubscriptiononchange)'
    );
    expect(client).toContain('#### Members (#client-realtimeclient-members)');
    expect(client).toContain('#### Parameters (#client-createrealtimeclient-parameters)');
  });

  it('declares the Symbols heading as an h3 with module-prefixed anchor', () => {
    for (const [modulePath, contents] of byPath) {
      const slug = modulePath.replace(/^.*\/realtime-sdk-/, '').replace(/\.md$/, '');
      expect(contents, modulePath).toContain(`### Symbols (#${slug}-symbols)`);
    }
  });

  it('emits Import specifier as a labelled line, not a heading', () => {
    for (const [modulePath, contents] of byPath) {
      expect(contents, modulePath).toContain('**Import specifier** `');
      expect(contents, modulePath).not.toContain('## Import specifier');
      expect(contents, modulePath).not.toContain('### Import specifier');
    }
  });
});

// ---------------------------------------------------------------------------
// Module pages
// ---------------------------------------------------------------------------

// OpenCode cuts a fetched page at 50 KiB or 2,000 lines (MAX_BYTES and MAX_LINES in its
// tool-output.ts), and an agent that gets a truncated reference falls back to reading
// .d.ts files. Every page in the SDK reference has to arrive whole.
const AGENT_FETCH_MAX_BYTES = 50 * 1024;
const AGENT_FETCH_MAX_LINES = 2000;

// A page can include more than one partial (Drizzle and Drizzle client share one, and Client
// is split across two pages), so the budget applies per page, with every partial it includes.
const importSpecifiersByPage = new Map();
for (const { pageSlug, importSpecifier } of PARTIALS) {
  const specifiers = importSpecifiersByPage.get(pageSlug) ?? [];
  if (!specifiers.includes(importSpecifier)) specifiers.push(importSpecifier);
  importSpecifiersByPage.set(pageSlug, specifiers);
}
const SDK_PAGES = [
  { contentPath: `${MODULE_PAGE_BASE.slice(1)}.md`, importSpecifiers: [] },
  ...[...importSpecifiersByPage].map(([page, importSpecifiers]) => ({
    contentPath: `${MODULE_PAGE_BASE.slice(1)}/${page}.md`,
    importSpecifiers,
  })),
];

describe('module pages', () => {
  it('gives every partial a page that includes it', () => {
    for (const { partialSlug, pageSlug } of PARTIALS) {
      const entry = Object.entries(sharedMdxComponents).find(
        ([, partial]) => partial === `shared-content/realtime-sdk-${partialSlug}`
      );
      expect(entry, `${partialSlug} has no shared-content component`).toBeDefined();
      const [component] = entry;
      const page = readFileSync(
        resolve(REPO_ROOT, `content${MODULE_PAGE_BASE}/${pageSlug}.md`),
        'utf8'
      );
      expect(page, partialSlug).toContain(`<${component} />`);
    }
  });

  it('links every generated symbol to the module page that declares its anchor', async () => {
    const pages = await generatePages();
    // Anchor ids declared on each module page, across every partial it includes.
    const idsByPage = new Map();
    for (const page of pages) {
      const slug = modulePageSlug(page.path.replace(/^.*\/realtime-sdk-/, '').replace(/\.md$/, ''));
      const ids = idsByPage.get(slug) ?? new Set();
      for (const id of declaredAnchorIds(page.contents)) ids.add(id);
      idsByPage.set(slug, ids);
    }
    let crossPageLinks = 0;
    for (const page of pages) {
      expect(page.contents, page.path).not.toContain(`](${MODULE_PAGE_BASE}#`);
      for (const [, slug, id] of page.contents.matchAll(
        new RegExp(`\\]\\(${MODULE_PAGE_BASE}/([a-z-]+)#([^)]+)\\)`, 'g')
      )) {
        crossPageLinks += 1;
        expect(idsByPage.get(slug)?.has(id), `${page.path}: ${slug}#${id}`).toBe(true);
      }
    }
    expect(crossPageLinks).toBeGreaterThan(0);
  });

  it('serves every SDK reference page, with its partial, within an agent fetch budget', async () => {
    const navigationMap = buildNavigationMap(REPO_ROOT);
    for (const { contentPath, importSpecifiers } of SDK_PAGES) {
      const { content } = await processFile(
        resolve(REPO_ROOT, 'content', contentPath),
        `https://neon.com/${contentPath.replace(/\.md$/, '')}`,
        REPO_ROOT
      );
      const served = addNavigationContext(content, contentPath, navigationMap);
      // The converter drops a shared-content component it doesn't know with only a
      // warning, which would leave a small page that passes the budget.
      for (const importSpecifier of importSpecifiers) {
        expect(served, `${contentPath} partial`).toContain(
          `**Import specifier** \`${importSpecifier}\``
        );
      }
      expect(Buffer.byteLength(served), `${contentPath} bytes`).toBeLessThanOrEqual(
        AGENT_FETCH_MAX_BYTES
      );
      expect(served.split('\n').length, `${contentPath} lines`).toBeLessThanOrEqual(
        AGENT_FETCH_MAX_LINES
      );
    }
  });
});

// ---------------------------------------------------------------------------
// Module order enforcement
// ---------------------------------------------------------------------------

describe('module order enforcement', () => {
  it('throws when a module in the artifact is missing from modules', async () => {
    const manifest = {
      // Missing TanStack DB and the rest
      modules: [
        { name: 'Backend', importSpecifier: '@neon/realtime/server' },
        { name: 'Client', importSpecifier: '@neon/realtime/client' },
        { name: 'React', importSpecifier: '@neon/realtime-react' },
      ],
    };
    await expect(generatePages({ manifest })).rejects.toThrow(
      /is in the artifact but not in modules/
    );
  });

  it('throws when modules names a module not in the artifact', async () => {
    const manifest = {
      modules: [
        { name: 'Backend', importSpecifier: '@neon/realtime/server' },
        { name: 'Client', importSpecifier: '@neon/realtime/client' },
        { name: 'React', importSpecifier: '@neon/realtime-react' },
        { name: 'TanStack DB', importSpecifier: '@neon/realtime-tanstack' },
        { name: 'Nonexistent', importSpecifier: '@neon/nonexistent' },
      ],
    };
    await expect(generatePages({ manifest })).rejects.toThrow(
      /in modules, but the artifact has no such module/
    );
  });

  it('generates partials in modules order', async () => {
    const pages = await generatePages();
    expect(pages.map((p) => p.path)).toEqual(EXPECTED_PATHS);
  });
});

// ---------------------------------------------------------------------------
// Function ordering
// ---------------------------------------------------------------------------

describe('function ordering', () => {
  let byPath;

  beforeAll(async () => {
    byPath = new Map((await generatePages()).map((page) => [page.path, page.contents]));
  });

  it('places functions before types and interfaces in every partial', () => {
    for (const moduleName of PARTIAL_MODULES) {
      const functions = new Set(
        (moduleByName.get(moduleName).children ?? [])
          .filter((child) => child.kind === KIND_FUNCTION)
          .map((child) => child.name)
      );
      for (const modulePath of partialPaths(moduleName)) {
        const names = exportHeadings(byPath.get(modulePath));
        const firstType = names.findIndex((name) => !functions.has(name));
        if (firstType === -1) continue;
        expect(
          names.slice(firstType).some((name) => functions.has(name)),
          modulePath
        ).toBe(false);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Declaration kinds and type variants
// ---------------------------------------------------------------------------

const intrinsic = (name) => ({ type: 'intrinsic', name });
const reference = (name) => ({ type: 'reference', name });
const functionType = (returns) => ({
  type: 'reflection',
  declaration: { signatures: [{ parameters: [], type: returns }] },
});

describe('declaration kinds', () => {
  it('labels classes and variables in the Symbols table', () => {
    expect(kindLabel({ kind: 128, name: 'Controller' })).toBe('Class');
    expect(kindLabel({ kind: 32, name: 'helpers' })).toBe('Variable');
  });

  it('renders a class signature with its type parameters and heritage', () => {
    const child = {
      kind: 128,
      name: 'Controller',
      typeParameters: [{ name: 'Row' }],
      extendedTypes: [reference('Base')],
      implementedTypes: [reference('Disposable')],
    };
    expect(declarationSignature(child)).toBe(
      'class Controller<Row> extends Base implements Disposable'
    );
  });

  it('renders a variable signature from its declared type', () => {
    const constant = { kind: 32, name: 'helpers', flags: { isConst: true }, type: reference('H') };
    expect(declarationSignature(constant)).toBe('const helpers: H');
    expect(declarationSignature({ ...constant, flags: {} })).toBe('let helpers: H');
  });

  it('fails loudly on a kind it does not know', () => {
    const namespace = { kind: 4, name: 'Internals' };
    expect(() => kindLabel(namespace)).toThrow(/Unsupported TypeDoc kind 4/);
    expect(() => declarationSignature(namespace)).toThrow(/Unsupported TypeDoc kind 4/);
  });
});

describe('renderType', () => {
  it('renders a conditional type', () => {
    const conditional = {
      type: 'conditional',
      checkType: reference('T'),
      extendsType: intrinsic('string'),
      trueType: reference('A'),
      falseType: reference('B'),
    };
    expect(renderType(conditional)).toBe('T extends string ? A : B');
    expect(renderType({ type: 'array', elementType: conditional })).toBe(
      '(T extends string ? A : B)[]'
    );
  });

  it('parenthesizes a function type inside a union', () => {
    const union = {
      type: 'union',
      types: [functionType(intrinsic('void')), intrinsic('undefined')],
    };
    expect(renderType(union)).toBe('(() => void) | undefined');
  });

  it('renders type predicates in TypeDoc 0.28 shape', () => {
    expect(
      renderType({ type: 'predicate', name: 'value', asserts: false, targetType: reference('Foo') })
    ).toBe('value is Foo');
    expect(renderType({ type: 'predicate', name: 'value', asserts: true })).toBe('asserts value');
    expect(
      renderType({ type: 'predicate', name: 'value', asserts: true, targetType: reference('Foo') })
    ).toBe('asserts value is Foo');
  });

  it('keeps typeof on a type query', () => {
    expect(renderType({ type: 'query', queryType: reference('x') })).toBe('typeof x');
  });

  it('fails loudly on a type variant it does not know', () => {
    expect(() => renderType({ type: 'templateLiteral' })).toThrow(
      /Unsupported TypeDoc type variant/
    );
  });
});

describe('table cells', () => {
  it('escapes the pipes in a union type so the row keeps its columns', () => {
    const moduleEntry = {
      name: 'Fixture',
      children: [
        {
          id: 1,
          kind: 256,
          name: 'Options',
          children: [
            {
              id: 2,
              kind: 1024,
              name: 'value',
              flags: {},
              type: { type: 'union', types: [intrinsic('string'), intrinsic('null')] },
            },
          ],
        },
      ],
      groups: [{ title: 'Interfaces', children: [1] }],
    };
    const artifact = { children: [moduleEntry] };
    const markdown = renderModulePartial(moduleEntry, 'fixture', buildSymbolIndex(artifact));
    const row = markdown.split('\n').find((line) => line.startsWith('| `value`'));
    expect(row).toBe('| `value` | `string \\| null` |  |');
  });
});

describe('split reference pages', () => {
  const clientModule = moduleByName.get('Client');
  const clientPartials = PARTIALS.filter((partial) => partial.moduleName === 'Client');

  // A small module with one export per kind the split can route, so each rule is isolated.
  const fixtureEntry = {
    name: 'Fixture',
    children: [
      { id: 1, kind: 256, name: 'Options', children: [] },
      { id: 2, kind: 2097152, name: 'Mode', children: [] },
      { id: 3, kind: 32, name: 'defaults', flags: {}, children: [] },
    ],
    groups: [{ title: 'All', children: [1, 2, 3] }],
  };
  const splitFixture = (pages) => {
    const partials = referencePartials({
      modules: [{ name: 'Fixture', importSpecifier: 'fixture', pages }],
    });
    return { partials, owners: assignExportsToPages(fixtureEntry, partials) };
  };

  it('keeps an unsplit module on one partial named after the module', () => {
    const drizzleClient = PARTIALS.find((partial) => partial.partialSlug === 'drizzle-client');
    expect(drizzleClient.pageSlug).toBe('drizzle');
    expect(PARTIALS.filter((partial) => partial.moduleName === 'Backend')).toHaveLength(1);
  });

  it('splits Client into a client page and a client-types page', () => {
    expect(clientPartials.map((partial) => partial.partialSlug)).toEqual([
      'client',
      'client-types',
    ]);
    const owners = assignExportsToPages(clientModule, clientPartials);
    expect(owners.size).toBe(clientModule.children.length);
  });

  it('keeps every anchor id the unsplit module declares, each on one page', () => {
    const index = buildSymbolIndex(artifact, PARTIALS);
    const whole = renderModulePartial(
      clientModule,
      '@neon/realtime/client',
      buildSymbolIndex(artifact)
    );
    const split = clientPartials.map((partial) =>
      renderModulePartial(clientModule, '@neon/realtime/client', index, partial, clientPartials)
    );
    const ids = (markdowns) =>
      markdowns
        .flatMap((markdown) => declaredAnchorIds(markdown))
        .filter((id) => !id.endsWith('-symbols'))
        .sort();
    expect(ids(split)).toEqual(ids([whole]));
    const headingsAcross = (markdowns) => markdowns.flatMap((markdown) => exportHeadings(markdown));
    expect(headingsAcross(split).sort()).toEqual(headingsAcross([whole]).sort());
  });

  it('renders only a page own exports and its own Symbols table', () => {
    const index = buildSymbolIndex({ children: [fixtureEntry] });
    const { partials } = splitFixture([
      { slug: 'fixture-a', kinds: ['Interface'] },
      { slug: 'fixture-b', kinds: ['Type alias', 'Variable'] },
    ]);
    const [first, second] = partials;
    const firstMarkdown = renderModulePartial(fixtureEntry, 'fixture', index, first, partials);
    const secondMarkdown = renderModulePartial(fixtureEntry, 'fixture', index, second, partials);
    expect(exportHeadings(firstMarkdown)).toEqual(['Options']);
    expect(exportHeadings(secondMarkdown)).toEqual(['Mode', 'defaults']);
    expect(firstMarkdown).toContain('### Symbols (#fixture-a-symbols)');
    expect(secondMarkdown).toContain('### Symbols (#fixture-b-symbols)');
    expect(secondMarkdown).not.toContain('### Options');
  });

  it('links a type to the page that carries it, with the same anchor', () => {
    const index = buildSymbolIndex(artifact, PARTIALS);
    const liveQueryState = [...index.values()].find((entry) => entry.name === 'LiveQueryState');
    const createRealtimeClient = [...index.values()].find(
      (entry) => entry.name === 'createRealtimeClient'
    );
    expect(liveQueryState.page).toBe('client-types');
    expect(symbolHref(liveQueryState)).toBe(
      `${MODULE_PAGE_BASE}/client-types#client-livequerystate`
    );
    expect(symbolHref(createRealtimeClient)).toBe(
      `${MODULE_PAGE_BASE}/client#client-createrealtimeclient`
    );
  });

  it('names a page that the module does not export', () => {
    expect(
      () =>
        splitFixture([
          { slug: 'fixture-a', names: ['Missing'] },
          { slug: 'fixture-b', kinds: ['Interface', 'Type alias', 'Variable'] },
        ]).owners
    ).toThrow(/names "Missing", which the module does not export/);
  });

  it('fails when an export lands on no page', () => {
    expect(
      () =>
        splitFixture([
          { slug: 'fixture-a', kinds: ['Interface'] },
          { slug: 'fixture-b', kinds: ['Variable'] },
        ]).owners
    ).toThrow(/Mode \(Type alias\) is on 0 pages/);
  });

  it('fails when an export lands on two pages', () => {
    expect(
      () =>
        splitFixture([
          { slug: 'fixture-a', kinds: ['Interface', 'Type alias'] },
          { slug: 'fixture-b', kinds: ['Type alias', 'Variable'] },
        ]).owners
    ).toThrow(/Mode \(Type alias\) is on 2 pages/);
  });

  it('lets a name claim an export ahead of a kind that also covers it', () => {
    const { owners, partials } = splitFixture([
      { slug: 'fixture-a', names: ['Mode'] },
      { slug: 'fixture-b', kinds: ['Interface', 'Type alias', 'Variable'] },
    ]);
    const mode = fixtureEntry.children.find((child) => child.name === 'Mode');
    expect(owners.get(mode.id)).toBe(partials[0]);
  });

  it('rejects a page with an unknown kind, and a split of one page', () => {
    expect(() =>
      referencePartials({
        modules: [
          {
            name: 'Fixture',
            importSpecifier: 'fixture',
            pages: [
              { slug: 'a', kinds: ['Namespace'] },
              { slug: 'b', kinds: ['Variable'] },
            ],
          },
        ],
      })
    ).toThrow(/unknown kind "Namespace"/);
    expect(() =>
      referencePartials({
        modules: [
          {
            name: 'Fixture',
            importSpecifier: 'fixture',
            pages: [{ slug: 'a', kinds: ['Variable'] }],
          },
        ],
      })
    ).toThrow(/at least two pages/);
  });
});

describe('vendored artifact', () => {
  it('carries no source locations or local paths', () => {
    const forbidden = new Set(['sources', 'symbolIdMap', 'files', 'readme', 'documents']);
    const found = [];
    const walk = (node, path) => {
      if (Array.isArray(node)) {
        node.forEach((item, i) => walk(item, `${path}[${i}]`));
      } else if (node && typeof node === 'object') {
        for (const [key, value] of Object.entries(node)) {
          if (forbidden.has(key)) found.push(`${path}.${key}`);
          walk(value, `${path}.${key}`);
        }
      }
    };
    walk(artifact, '$');
    expect(found).toEqual([]);
    expect(JSON.stringify(artifact)).not.toMatch(/"\/(Users|home|private|tmp|var)\//);
  });
});

describe('re-exports and inherited members', () => {
  const text = (value) => ({ summary: [{ kind: 'text', text: value }] });

  it('gives a re-export row the summary of the declaration it points at', () => {
    const moduleEntry = {
      id: 0,
      name: 'Fixture',
      kind: 2,
      children: [
        {
          id: 1,
          name: 'Original',
          kind: 2097152,
          flags: {},
          comment: text('One or more values.'),
          type: { type: 'intrinsic', name: 'string' },
        },
        { id: 2, name: 'Alias', kind: 4194304, flags: {}, target: 1 },
      ],
      groups: [
        { title: 'Type Aliases', children: [1] },
        { title: 'References', children: [2] },
      ],
    };
    const artifact = { children: [moduleEntry] };
    const markdown = renderModulePartial(moduleEntry, 'fixture', buildSymbolIndex(artifact));
    const row = markdown.split('\n').find((line) => line.startsWith('| [`Alias`]'));
    expect(row).toContain('One or more values.');
  });

  it('drops static members inherited from outside the SDK and keeps inherited instance members', () => {
    const inherited = (name) => ({ type: 'reference', target: -1, name: `Error.${name}` });
    const artifact = {
      children: [
        {
          name: 'Backend',
          children: [
            {
              name: 'QueryRequestError',
              children: [
                { name: 'code', flags: {} },
                {
                  name: 'message',
                  flags: { isExternal: true },
                  inheritedFrom: inherited('message'),
                },
                {
                  name: 'prepareStackTrace',
                  flags: { isExternal: true, isStatic: true },
                  inheritedFrom: inherited('prepareStackTrace'),
                },
                { name: 'ownStatic', flags: { isStatic: true } },
              ],
            },
          ],
        },
      ],
    };
    const pruned = pruneInheritedExternalStatics(artifact);
    const names = pruned.children[0].children[0].children.map((member) => member.name);
    expect(names).toEqual(['code', 'message', 'ownStatic']);
    expect(artifact.children[0].children[0].children).toHaveLength(4);
  });
});

describe('inheritedNote', () => {
  const member = (name, pkg) => ({
    flags: { isExternal: true },
    inheritedFrom: { type: 'reference', target: -1, name, package: pkg },
  });

  it('names the external owner of an undocumented inherited member', () => {
    expect(inheritedNote(member('Error.message', 'typescript'))).toBe('Inherited from `Error`.');
  });

  it('names the package when the owner is a utility type such as Omit', () => {
    expect(inheritedNote(member('Omit.id', '@tanstack/db'))).toBe('Inherited from `@tanstack/db`.');
  });

  it('adds nothing for members declared in the SDK', () => {
    expect(inheritedNote({ flags: {} })).toBe('');
  });
});
