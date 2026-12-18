#!/usr/bin/env node
/**
 * Unified verifier for Neon's agent / discovery endpoints.
 *
 * Reads the catalog (config/agent-endpoints.yaml) and, for every entry, runs
 * the validator named in its `validator` field. Each validator checks that the
 * served payload BOTH matches its governing spec AND is up to date with the
 * spec-agnostic source of truth (src/constants/agent-discovery.js). Model
 * catalog verification is folded in here too, so a single command / CI job
 * covers every discovery surface. /models.json is itself a source of truth, so
 * what gets verified there is the catalog's own shape offline, and how far the
 * models.dev mirror has fallen behind it live.
 *
 * The run never stops at the first failure: it collects every check across all
 * endpoints and prints exactly what failed and why, then exits non-zero if any
 * check failed.
 *
 * Usage:
 *   node scripts/verify-agent-endpoints.mjs               # offline (PR gate)
 *   node scripts/verify-agent-endpoints.mjs --live        # + fetch neon.com and check the models.dev mirror
 *   node scripts/verify-agent-endpoints.mjs --live --base https://preview.example.com
 *   node scripts/verify-agent-endpoints.mjs --json        # machine-readable
 */

import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import zlib from 'zlib';

import Ajv from 'ajv';
import { load as loadYaml } from 'js-yaml';

import { validateCatalog } from './lib/models-catalog.mjs';

const require = createRequire(import.meta.url);
const { buildSkillTar, readSkillFiles } = require('../src/scripts/generate-skills-index.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const args = process.argv.slice(2);
const LIVE = args.includes('--live');
const JSON_MODE = args.includes('--json');
const BASE_URL = (() => {
  const i = args.indexOf('--base');
  return i !== -1 && args[i + 1] ? args[i + 1].replace(/\/$/, '') : 'https://neon.com';
})();

const CATALOG_PATH = path.join(ROOT, 'config/agent-endpoints.yaml');
const SOT_PATH = path.join(ROOT, 'src/constants/agent-discovery.js');
const SKILLS_DIR = path.join(ROOT, 'public/docs/ai/skills');
const AGENT_SKILLS_SCHEMA = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';

const ajv = new Ajv({ allErrors: true, strict: false });

// ── small helpers ────────────────────────────────────────────────────────────

const ok = (name, detail) => ({ name, ok: true, detail });
const fail = (name, detail) => ({ name, ok: false, detail });

function schemaCheck(specName, schema, data) {
  const validate = ajv.compile(schema);
  if (validate(data)) return ok(`schema (${specName})`);
  const msg = (validate.errors || [])
    .map((e) => `${e.instancePath || '(root)'} ${e.message}`)
    .join('; ');
  return fail(`schema (${specName})`, msg);
}

function equalsCheck(name, actual, expected) {
  return actual === expected
    ? ok(name, actual)
    : fail(name, `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

function isUrl(value) {
  try {
    return Boolean(new URL(value));
  } catch {
    return false;
  }
}

// JSON.stringify with sorted object keys, so key order doesn't count as a difference.
function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value);
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf-8'));
}

async function fetchServed(servedPath) {
  const url = `${BASE_URL}${servedPath}`;
  const res = await fetch(url, { headers: { Accept: '*/*' } });
  const body = await res.text();
  return { url, status: res.status, contentType: res.headers.get('content-type') || '', body };
}

// Obtain the offline payload for an entry (builder output or committed file).
function offlinePayload(entry, sot) {
  if (entry.check === 'builder') {
    const build = sot[entry.builder];
    if (typeof build !== 'function') {
      throw new Error(`builder "${entry.builder}" not exported from constants/agent-discovery`);
    }
    return build();
  }
  if (entry.check === 'file') return readJson(entry.file);
  return null; // live-only
}

// ── per-spec validators ───────────────────────────────────────────────────────
// Each returns an array of check results. `sot` is the source-of-truth module.

const SCHEMAS = {
  mcpWellKnown: {
    type: 'object',
    required: ['name', 'version', 'remotes'],
    properties: {
      name: { type: 'string' },
      version: { type: 'string' },
      remotes: {
        type: 'array',
        minItems: 1,
        items: { type: 'object', required: ['type', 'url'] },
      },
    },
  },
  // integrations.sh owner declaration (v3). Mirrors the parts of its Effect
  // schema (src/lib/discovery-schema.ts in UsefulSoftwareCo/integrations) that
  // decide whether the file is accepted; a file that fails there is ignored.
  integrationsJson: {
    type: 'object',
    required: ['version'],
    properties: {
      version: { const: 3 },
      summary: { type: 'string' },
      credentials: {
        type: 'object',
        additionalProperties: {
          type: 'object',
          required: ['type', 'label', 'setup'],
          properties: {
            type: {
              enum: [
                'api_key',
                'basic',
                'bearer',
                'oauth2',
                'oauth2_cc',
                'oauth1',
                'jwt',
                'app',
                'two_step',
                'signature',
                'aws_sigv4',
                'tba',
                'compound',
                'custom',
              ],
            },
            label: { type: 'string' },
            setup: { type: 'string' },
            generateUrl: { type: 'string' },
          },
        },
      },
      surfaces: {
        type: 'array',
        items: {
          type: 'object',
          required: ['type', 'slug', 'name', 'basis', 'auth'],
          properties: {
            type: { enum: ['http', 'graphql', 'mcp', 'cli'] },
            slug: { type: 'string' },
            name: { type: 'string' },
            basis: {
              type: 'object',
              required: ['via'],
              properties: { via: { enum: ['detected', 'discovered', 'declared'] } },
            },
            auth: {
              type: 'object',
              required: ['status'],
              properties: {
                status: { enum: ['none', 'required', 'unknown'] },
                entries: {
                  type: 'array',
                  items: {
                    type: 'object',
                    required: ['use', 'basis'],
                    properties: {
                      use: {
                        type: 'array',
                        items: { type: 'object', required: ['id', 'mechanics'] },
                      },
                    },
                  },
                },
              },
              // A "required" status must say how to authenticate.
              if: { properties: { status: { const: 'required' } } },
              then: { required: ['entries'] },
            },
          },
        },
      },
    },
  },
  mcpServerCard: {
    type: 'object',
    required: ['$schema', 'url', 'authentication', 'name', 'version', 'description', 'remotes'],
    properties: {
      $schema: {
        type: 'string',
        pattern:
          '^https://static\\.modelcontextprotocol\\.io/schemas/v1/server-card\\.schema\\.json$',
      },
      url: { type: 'string' },
      endpoint: { type: 'string' },
      name: { type: 'string', pattern: '^[a-zA-Z0-9.-]+/[a-zA-Z0-9._-]+$' },
      version: { type: 'string' },
      description: { type: 'string', minLength: 1, maxLength: 100 },
      title: { type: 'string', minLength: 1, maxLength: 100 },
      repository: { type: 'object', required: ['url', 'source'] },
      remotes: {
        type: 'array',
        minItems: 1,
        items: { type: 'object', required: ['type', 'url'] },
      },
      authentication: {
        type: 'object',
        required: ['type'],
        properties: { type: { type: 'string' }, authorization_server: { type: 'string' } },
      },
      serverInfo: { type: 'object' },
      capabilities: { type: 'object' },
    },
  },
  docsMcpServerCard: {
    type: 'object',
    required: ['$schema', 'name', 'version', 'description', 'remotes'],
    properties: {
      $schema: {
        type: 'string',
        pattern:
          '^https://static\\.modelcontextprotocol\\.io/schemas/v1/server-card\\.schema\\.json$',
      },
      name: { type: 'string', pattern: '^[a-zA-Z0-9.-]+/[a-zA-Z0-9._-]+$' },
      version: { type: 'string' },
      description: { type: 'string', minLength: 1, maxLength: 100 },
      title: { type: 'string', minLength: 1, maxLength: 100 },
      repository: { type: 'object', required: ['url', 'source'] },
      remotes: {
        type: 'array',
        minItems: 1,
        items: { type: 'object', required: ['type', 'url'] },
      },
    },
  },
  apiCatalog: {
    type: 'object',
    required: ['linkset'],
    properties: {
      linkset: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['anchor'],
          properties: {
            anchor: { type: 'string' },
            item: {
              type: 'array',
              items: {
                type: 'object',
                required: ['href'],
                properties: { href: { type: 'string' } },
              },
            },
            'service-desc': {
              type: 'array',
              items: {
                type: 'object',
                required: ['href'],
                properties: { href: { type: 'string' }, type: { type: 'string' } },
              },
            },
            'service-doc': {
              type: 'array',
              items: {
                type: 'object',
                required: ['href'],
                properties: { href: { type: 'string' } },
              },
            },
          },
        },
      },
    },
  },
  agentSkillsIndex: {
    type: 'object',
    required: ['$schema', 'skills'],
    properties: {
      $schema: { type: 'string' },
      skills: {
        type: 'array',
        minItems: 1,
        items: {
          type: 'object',
          required: ['name', 'type', 'description', 'url', 'digest'],
          properties: {
            name: { type: 'string' },
            type: { type: 'string' },
            description: { type: 'string' },
            url: { type: 'string' },
            digest: { type: 'string', pattern: '^sha256:[a-f0-9]{64}$' },
          },
        },
      },
    },
  },
  aiCatalog: {
    type: 'object',
    required: ['specVersion', 'host', 'entries'],
    properties: {
      specVersion: { type: 'string' },
      host: {
        type: 'object',
        required: ['identifier'],
        properties: { identifier: { type: 'string' } },
      },
      entries: {
        type: 'array',
        minItems: 1,
        items: { type: 'object', required: ['identifier', 'displayName', 'type', 'url'] },
      },
    },
  },
  modelsJson: {
    type: 'object',
    required: ['neon'],
    properties: {
      neon: {
        type: 'object',
        required: ['models'],
        properties: {
          models: {
            type: 'object',
            minProperties: 1,
            additionalProperties: {
              type: 'object',
              required: ['name'],
              properties: { name: { type: 'string' } },
            },
          },
        },
      },
    },
  },
  openapi: {
    type: 'object',
    required: ['openapi', 'info'],
    properties: {
      openapi: { type: 'string' },
      info: { type: 'object', required: ['title'], properties: { title: { type: 'string' } } },
    },
  },
  claimableAuthorizationServer: {
    type: 'object',
    required: [
      'issuer',
      'token_endpoint',
      'jwks_uri',
      'grant_types_supported',
      'token_endpoint_auth_methods_supported',
      'response_types_supported',
      'agent_auth',
    ],
    properties: {
      issuer: { type: 'string' },
      token_endpoint: { type: 'string' },
      revocation_endpoint: { type: 'string' },
      jwks_uri: { type: 'string' },
      grant_types_supported: { type: 'array', items: { type: 'string' } },
      token_endpoint_auth_methods_supported: { type: 'array', items: { type: 'string' } },
      response_types_supported: { type: 'array', items: { type: 'string' } },
      agent_auth: {
        type: 'object',
        required: ['skill', 'identity_endpoint', 'claim_endpoint'],
        properties: {
          skill: { type: 'string' },
          identity_endpoint: { type: 'string' },
          claim_endpoint: { type: 'string' },
          identity_types_supported: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

const VALIDATORS = {
  'mcp-well-known'(payload, entry, sot, { live, upstreamJson, upstreamError }) {
    const remote = payload.remotes?.[0] || {};
    const checks = [
      schemaCheck(entry.spec.name, SCHEMAS.mcpWellKnown, payload),
      equalsCheck('remote url matches SoT connectUrl', remote.url, sot.MCP_SERVER.connectUrl),
      equalsCheck('remote type matches SoT transport', remote.type, sot.MCP_SERVER.transport),
      equalsCheck('name matches SoT registry name', payload.name, sot.MCP_SERVER.registry.name),
      equalsCheck('top-level url matches SoT connectUrl', payload.url, sot.MCP_SERVER.connectUrl),
    ];
    // The registry fields are copied from upstream server.json, so live runs
    // catch a version bump or edit there that this copy hasn't picked up.
    if (live && entry.upstream) {
      if (upstreamError) {
        checks.push(fail('matches upstream server.json', upstreamError));
      } else {
        // Compare only the fields upstream defines; the top-level `url` and
        // `transport` are additions for readers that expect Mintlify's shape.
        const drift = Object.keys(upstreamJson).filter(
          (key) => canonicalJson(upstreamJson[key]) !== canonicalJson(payload[key])
        );
        checks.push(
          drift.length === 0
            ? ok('matches upstream server.json', entry.upstream)
            : fail('matches upstream server.json', `differs in: ${drift.join(', ')}`)
        );
      }
    }
    return checks;
  },

  'integrations-json'(payload, entry, sot) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.integrationsJson, payload)];
    const credentialIds = new Set(Object.keys(payload.credentials || {}));
    const surfaces = payload.surfaces || [];
    const unresolved = surfaces.flatMap((surface) =>
      (surface.auth?.entries || []).flatMap((authEntry) =>
        (authEntry.use || [])
          .filter((use) => !credentialIds.has(use.id))
          .map((use) => `${surface.slug}:${use.id}`)
      )
    );
    checks.push(
      unresolved.length === 0
        ? ok('auth references defined credentials')
        : fail('auth references defined credentials', unresolved.join(', '))
    );
    const notDeclaredHere = surfaces.filter(
      (surface) =>
        surface.basis?.via !== 'declared' || surface.basis?.source !== sot.INTEGRATIONS.url
    );
    checks.push(
      notDeclaredHere.length === 0
        ? ok('surfaces declared at SoT url', sot.INTEGRATIONS.url)
        : fail(
            'surfaces declared at SoT url',
            notDeclaredHere.map((surface) => surface.slug).join(', ')
          )
    );
    const bySlug = Object.fromEntries(surfaces.map((surface) => [surface.slug, surface]));
    checks.push(
      equalsCheck('neon-api url matches SoT baseUrl', bySlug['neon-api']?.url, sot.NEON_API.baseUrl)
    );
    checks.push(
      equalsCheck(
        'neon-api spec matches SoT openApiSpecUrl',
        bySlug['neon-api']?.spec,
        sot.NEON_API.openApiSpecUrl
      )
    );
    checks.push(
      equalsCheck(
        'neon-mcp-server url matches SoT connectUrl',
        bySlug['neon-mcp-server']?.url,
        sot.MCP_SERVER.connectUrl
      )
    );
    return checks;
  },

  'mcp-server-card'(payload, entry, sot) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.mcpServerCard, payload)];
    checks.push(equalsCheck('url matches SoT connectUrl', payload.url, sot.MCP_SERVER.connectUrl));
    checks.push(
      equalsCheck(
        'remotes[0].url matches SoT connectUrl',
        payload.remotes?.[0]?.url,
        sot.MCP_SERVER.connectUrl
      )
    );
    checks.push(
      equalsCheck('name matches SoT registry name', payload.name, sot.MCP_SERVER.registry.name)
    );
    checks.push(
      equalsCheck(
        'authorization_server matches SoT',
        payload.authentication?.authorization_server,
        sot.MCP_SERVER.authorizationServer
      )
    );
    checks.push(
      payload.url && isUrl(payload.url)
        ? ok('url is a valid URL')
        : fail('url is a valid URL', payload.url)
    );
    return checks;
  },

  'docs-mcp-server-card'(payload, entry, sot) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.docsMcpServerCard, payload)];
    checks.push(
      equalsCheck(
        'remotes[0].url matches SoT connectUrl',
        payload.remotes?.[0]?.url,
        sot.DOCS_MCP_SERVER.connectUrl
      )
    );
    checks.push(equalsCheck('name matches SoT name', payload.name, sot.DOCS_MCP_SERVER.name));
    return checks;
  },

  'api-catalog'(payload, entry, sot) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.apiCatalog, payload)];
    const catalog = payload.linkset?.[0] || {};
    checks.push(
      equalsCheck('first anchor is the catalog URL', catalog.anchor, sot.NEON_API.catalogUrl)
    );
    checks.push(
      equalsCheck('item href matches SoT baseUrl', catalog.item?.[0]?.href, sot.NEON_API.baseUrl)
    );
    const link = payload.linkset?.find((l) => l.anchor === sot.NEON_API.baseUrl) || {};
    checks.push(equalsCheck('anchor matches SoT baseUrl', link.anchor, sot.NEON_API.baseUrl));
    checks.push(
      equalsCheck(
        'service-desc href matches SoT openApiSpecUrl',
        link['service-desc']?.[0]?.href,
        sot.NEON_API.openApiSpecUrl
      )
    );
    checks.push(
      equalsCheck(
        'service-doc href matches SoT docsUrl',
        link['service-doc']?.[0]?.href,
        sot.NEON_API.docsUrl
      )
    );
    return checks;
  },

  async 'agent-skills-index'(payload, entry) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.agentSkillsIndex, payload)];
    checks.push(equalsCheck('$schema is agentskills 0.2.0', payload.$schema, AGENT_SKILLS_SCHEMA));
    // Up-to-date: every listed digest must match the served artifact, and an
    // archive must unpack to exactly the files in the skill directory.
    for (const skill of payload.skills || []) {
      const skillPath =
        skill.type === 'archive'
          ? path.join(ROOT, 'public/.well-known/agent-skills', `${skill.name}.tar.gz`)
          : path.join(SKILLS_DIR, skill.name, 'SKILL.md');
      if (!fs.existsSync(skillPath)) {
        checks.push(
          fail(
            `digest up to date: ${skill.name}`,
            `missing ${path.relative(ROOT, skillPath)} — run \`npm run generate:skills\``
          )
        );
        continue;
      }
      if (skill.type === 'archive') {
        const expected = buildSkillTar(await readSkillFiles(path.join(SKILLS_DIR, skill.name)));
        checks.push(
          zlib.gunzipSync(fs.readFileSync(skillPath)).equals(expected)
            ? ok(`archive matches skill files: ${skill.name}`)
            : fail(
                `archive matches skill files: ${skill.name}`,
                'archive is stale — run `npm run generate:skills`'
              )
        );
      }
      const digest =
        'sha256:' + crypto.createHash('sha256').update(fs.readFileSync(skillPath)).digest('hex');
      checks.push(
        digest === skill.digest
          ? ok(`digest up to date: ${skill.name}`)
          : fail(
              `digest up to date: ${skill.name}`,
              `index digest is stale — run \`npm run generate:skills\` (indexed ${skill.digest.slice(0, 19)}…, actual ${digest.slice(0, 19)}…)`
            )
      );
    }
    return checks;
  },

  'ai-catalog'(payload, entry, sot) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.aiCatalog, payload)];
    const mcpUrls = (payload.entries || [])
      .filter((e) => e.type === 'application/mcp-server-card+json')
      .map((e) => e.url);
    for (const [label, cardUrl] of [
      ['MCP', sot.MCP_SERVER.cardUrl],
      ['docs MCP', sot.DOCS_MCP_SERVER.cardUrl],
    ]) {
      checks.push(
        mcpUrls.includes(cardUrl)
          ? ok(`${label} entry url matches SoT cardUrl`, cardUrl)
          : fail(`${label} entry present`, `no MCP server card entry for ${cardUrl}`)
      );
    }
    // Cross-file: catalog skills must match the agent-skills index skills.
    try {
      const skillsIndex = readJson('public/.well-known/agent-skills/index.json');
      const indexNames = new Set((skillsIndex.skills || []).map((s) => s.name));
      const catalogSkillNames = (payload.entries || [])
        .filter((e) => e.type === 'application/agent-skills+md')
        .map((e) => e.identifier.split(':').pop());
      const mismatched = catalogSkillNames.filter((n) => !indexNames.has(n));
      checks.push(
        mismatched.length === 0
          ? ok('skills consistent with agent-skills index')
          : fail(
              'skills consistent with agent-skills index',
              `not in index: ${mismatched.join(', ')} — run \`npm run generate:skills\``
            )
      );
    } catch (err) {
      checks.push(fail('skills consistent with agent-skills index', err.message));
    }
    return checks;
  },

  // /models.json is not a copy of models.dev, so offline verification validates
  // the catalog on its own terms: the invariants are stated and checked here.
  // The build-time refresh from the gateway runs the same validateCatalog.
  'models-json'(payload, entry, sot, { live }) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.modelsJson, payload)];

    const errors = validateCatalog(payload);
    checks.push(
      errors.length === 0
        ? ok('catalog is well formed', `${Object.keys(payload.neon.models).length} models`)
        : fail('catalog is well formed', errors.slice(0, 10).join('; '))
    );

    if (live && entry.liveSync) {
      const res = spawnSync('node', [path.join(ROOT, entry.liveSync), '--ci'], {
        cwd: ROOT,
        encoding: 'utf-8',
      });
      const output = `${res.stdout || ''}${res.stderr || ''}`.trim();
      // Exit 0 covers both "mirrored" and "models.dev is behind". Lag is the
      // normal state of an in-flight change and must not fail the run; the
      // workflow reports it as sync debt instead.
      if (res.status === 0) {
        const debt = output.includes('[SYNC DEBT]');
        checks.push(
          ok('models.dev mirror', debt ? 'behind — upstream PR owed' : output.split('\n').pop())
        );
      } else if (res.status === 1) {
        checks.push(fail('models.dev mirror', `advertises a model we do not publish — ${output}`));
      } else {
        checks.push(
          fail('models.dev mirror', `sync check errored (exit ${res.status}) — ${output}`)
        );
      }
    }
    return checks;
  },

  // /models pairs each model with the code examples that work for it. Offline we can only
  // check the committed capability data is well formed; the cross-endpoint comparison needs
  // both endpoints live, so it runs via liveSync.
  'models-rest'(payload, entry, sot, { live }) {
    const checks = [];
    const models = Array.isArray(payload?.models) ? payload.models : null;
    checks.push(
      models && models.length > 0
        ? ok('capability data present', `${models.length} models probed ${payload.probedAt || '?'}`)
        : fail('capability data present', 'capabilities.json has no models array')
    );

    if (models) {
      const REQUIRED = ['id', 'chat', 'nativeDialect', 'webSearch', 'imageGeneration'];
      const incomplete = models
        .filter((m) => REQUIRED.some((k) => m[k] === undefined))
        .map((m) => m.id || '(unnamed)');
      checks.push(
        incomplete.length === 0
          ? ok('every model has complete capability data')
          : fail('every model has complete capability data', `incomplete: ${incomplete.join(', ')}`)
      );
    }

    if (live && entry.liveSync) {
      const res = spawnSync('node', [path.join(ROOT, entry.liveSync), '--live', '--ci'], {
        cwd: ROOT,
        encoding: 'utf-8',
      });
      const output = `${res.stdout || ''}${res.stderr || ''}`.trim();
      if (res.status === 0) {
        checks.push(ok('core data matches /models.json', output.split('\n').pop()));
      } else if (res.status === 1) {
        checks.push(fail('core data matches /models.json', `endpoint drift — ${output}`));
      } else {
        checks.push(
          fail(
            'core data matches /models.json',
            `sync check errored (exit ${res.status}) — ${output}`
          )
        );
      }
    }
    return checks;
  },

  'llms-txt'(payload, entry, sot, { live, liveBody }) {
    if (!live) return [ok('generator present (checked live)', entry.generator)];
    const checks = [];
    checks.push(
      liveBody && liveBody.length > 0 ? ok('non-empty') : fail('non-empty', 'empty body')
    );
    checks.push(
      /neon/i.test(liveBody || '') ? ok('mentions Neon') : fail('mentions Neon', 'no "Neon" found')
    );
    return checks;
  },

  async 'sitemap-md'(payload, entry, sot, { live, liveBody }) {
    if (!live) {
      const route = fs.readFileSync(path.join(ROOT, entry.routeFile), 'utf-8');
      return [
        route.includes('getSitemapMarkdown')
          ? ok('route delegates to getSitemapMarkdown', entry.routeFile)
          : fail('route delegates to getSitemapMarkdown', `${entry.routeFile} does not use it`),
        equalsCheck('SoT path matches servedPath', sot.SITEMAP_MD.path, entry.servedPath),
      ];
    }
    const body = liveBody || '';
    const checks = [
      /^# .+/m.test(body) ? ok('has an H1') : fail('has an H1', 'no "# " heading'),
      /^## .+/m.test(body) ? ok('has H2 sections') : fail('has H2 sections', 'no "## " heading'),
      /^- \[[^\]]+\]\(https?:\/\/[^)]+\)/m.test(body)
        ? ok('has Markdown links')
        : fail('has Markdown links', 'no "- [Title](url)" list items'),
    ];
    for (const alias of sot.SITEMAP_MD.aliases) {
      try {
        const served = await fetchServed(alias);
        checks.push(
          served.status === 200 && served.body === body
            ? ok(`alias ${alias} serves the sitemap`)
            : fail(`alias ${alias} serves the sitemap`, `${served.url} -> ${served.status}`)
        );
      } catch (err) {
        checks.push(fail(`alias ${alias} serves the sitemap`, err.message));
      }
    }
    return checks;
  },

  openapi(payload, entry, sot, { live, liveJson }) {
    if (!live) {
      // Offline: the spec is served via a rewrite; assert the rewrite is declared.
      const cfg = fs.readFileSync(path.join(ROOT, entry.rewriteFile), 'utf-8');
      return [
        cfg.includes("source: '/openapi.json'")
          ? ok('rewrite declared in next.config.js')
          : fail('rewrite declared in next.config.js', "no source: '/openapi.json' rewrite found"),
      ];
    }
    if (!liveJson) return [fail(`schema (${entry.spec.name})`, 'response was not valid JSON')];
    return [schemaCheck(entry.spec.name, SCHEMAS.openapi, liveJson)];
  },

  'claimable-authorization-server'(payload, entry, sot) {
    const checks = [schemaCheck(entry.spec.name, SCHEMAS.claimableAuthorizationServer, payload)];
    checks.push(equalsCheck('issuer matches SoT', payload.issuer, sot.CLAIMABLE.issuer));
    checks.push(
      equalsCheck('token_endpoint matches SoT', payload.token_endpoint, sot.CLAIMABLE.tokenEndpoint)
    );
    checks.push(equalsCheck('jwks_uri matches SoT', payload.jwks_uri, sot.CLAIMABLE.jwksUri));
    checks.push(
      Array.isArray(payload.token_endpoint_auth_methods_supported) &&
        payload.token_endpoint_auth_methods_supported.includes('none')
        ? ok('token endpoint advertises no client authentication')
        : fail(
            'token endpoint advertises no client authentication',
            payload.token_endpoint_auth_methods_supported
          )
    );
    checks.push(
      equalsCheck('agent_auth.skill matches SoT', payload.agent_auth?.skill, sot.CLAIMABLE.skillUrl)
    );
    checks.push(
      equalsCheck(
        'identity_endpoint matches SoT',
        payload.agent_auth?.identity_endpoint,
        sot.CLAIMABLE.identityEndpoint
      )
    );
    const skill = new URL(sot.CLAIMABLE.skillUrl);
    const issuer = new URL(sot.CLAIMABLE.issuer);
    checks.push(
      skill.origin === issuer.origin
        ? ok('skill is on the issuer host')
        : fail('skill is on the issuer host', `${skill.origin} vs ${issuer.origin}`)
    );
    checks.push(
      issuer.pathname.replace(/\/+$/, '') !== ''
        ? ok('issuer is a path identifier')
        : fail('issuer is a path identifier', issuer.href)
    );
    try {
      const markdown = fs.readFileSync(path.join(ROOT, sot.CLAIMABLE.authMarkdownPath), 'utf-8');
      for (const [name, value] of [
        ['skill URL', sot.CLAIMABLE.skillUrl],
        ['token endpoint', sot.CLAIMABLE.tokenEndpoint],
        ['identity endpoint', sot.CLAIMABLE.identityEndpoint],
        ['resource', sot.CLAIMABLE.resource],
        ['issuer', sot.CLAIMABLE.issuer],
      ]) {
        checks.push(
          markdown.includes(value)
            ? ok(`auth.md contains ${name}`)
            : fail(`auth.md contains ${name}`, `missing ${value}`)
        );
      }
    } catch (err) {
      checks.push(fail('auth.md readable', err.message));
    }
    return checks;
  },
};

// ── run one entry ─────────────────────────────────────────────────────────────

async function runEntry(entry, sot) {
  const checks = [];

  // For builder-backed routes, assert the route actually delegates to the builder
  // (guards against someone re-hardcoding values in the route file).
  if (entry.check === 'builder' && entry.routeFile) {
    const src = fs.readFileSync(path.join(ROOT, entry.routeFile), 'utf-8');
    checks.push(
      src.includes(entry.builder)
        ? ok('route delegates to SoT builder', entry.builder)
        : fail(
            'route delegates to SoT builder',
            `${entry.routeFile} does not reference ${entry.builder}`
          )
    );
  }

  // Live fetch context (used by several validators + content-type check).
  let live = { live: LIVE, liveBody: null, liveJson: null };
  if (LIVE) {
    try {
      const served = await fetchServed(entry.servedPath);
      live.liveBody = served.body;
      try {
        live.liveJson = JSON.parse(served.body);
      } catch {
        live.liveJson = null;
      }
      checks.push(
        served.status === 200
          ? ok('served 200', `${served.url}`)
          : fail('served 200', `${served.url} -> ${served.status}`)
      );
      if (entry.contentType) {
        checks.push(
          served.contentType.includes(entry.contentType.split(';')[0])
            ? ok('content-type', served.contentType)
            : fail(
                'content-type',
                `expected ${entry.contentType}, got ${served.contentType || '(none)'}`
              )
        );
      }
    } catch (err) {
      checks.push(fail('served 200', `${BASE_URL}${entry.servedPath} -> ${err.message}`));
    }

    // Entries mirrored from an upstream document get it fetched for comparison.
    if (entry.upstream) {
      try {
        const res = await fetch(entry.upstream);
        if (res.ok) live.upstreamJson = await res.json();
        else live.upstreamError = `${entry.upstream} -> ${res.status}`;
      } catch (err) {
        live.upstreamError = `${entry.upstream} -> ${err.message}`;
      }
    }
  }

  const validator = VALIDATORS[entry.validator];
  if (!validator) {
    checks.push(fail('validator exists', `no validator "${entry.validator}"`));
    return checks;
  }

  try {
    const payload = offlinePayload(entry, sot);
    checks.push(...(await validator(payload, entry, sot, live)));
  } catch (err) {
    checks.push(fail('validate', err.message));
  }

  return checks;
}

// ── main ──────────────────────────────────────────────────────────────────────

async function main() {
  const catalog = loadYaml(fs.readFileSync(CATALOG_PATH, 'utf-8'));
  const sot = require(SOT_PATH);

  const results = [];
  for (const entry of catalog.endpoints) {
    const checks = await runEntry(entry, sot);
    results.push({ entry, checks, ok: checks.every((c) => c.ok) });
  }

  if (JSON_MODE) {
    console.log(
      JSON.stringify({ mode: LIVE ? 'live' : 'offline', base: BASE_URL, results }, null, 2)
    );
    process.exit(results.every((r) => r.ok) ? 0 : 1);
  }

  console.log(`\nAgent-discovery verification  (mode: ${LIVE ? `live ${BASE_URL}` : 'offline'})\n`);

  let passedEntries = 0;
  let totalChecks = 0;
  let failedChecks = 0;

  for (const { entry, checks, ok: entryOk } of results) {
    if (entryOk) passedEntries += 1;
    console.log(`${entryOk ? 'PASS' : 'FAIL'}  ${entry.id.padEnd(22)} ${entry.name}`);
    for (const c of checks) {
      totalChecks += 1;
      if (!c.ok) failedChecks += 1;
      const mark = c.ok ? '  ✓' : '  ✗';
      console.log(
        `${mark} ${c.name}${c.detail && (!c.ok || c.detail !== true) ? `  ${c.detail}` : ''}`
      );
    }
    if (!entryOk) {
      console.log(`      spec: ${entry.spec.name} → ${entry.spec.url}`);
      if (entry.generator) console.log(`      regenerate: node ${entry.generator}`);
      // Authored endpoints have no generator; "regenerate" would be wrong advice.
      else if (entry.editedBy) console.log(`      maintained: ${entry.editedBy}`);
    }
    console.log('');
  }

  console.log('─'.repeat(60));
  console.log(
    `${passedEntries}/${results.length} endpoints passed  (${totalChecks - failedChecks}/${totalChecks} checks)\n`
  );

  process.exit(failedChecks > 0 ? 1 : 0);
}

main()
  .then(() => {})
  .catch((err) => {
    console.error('Verifier crashed:', err.stack || err.message);
    process.exit(2);
  });
