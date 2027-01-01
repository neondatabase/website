import { createRequire } from 'module';

import { describe, it, expect } from 'vitest';

// Use createRequire so we can load the CJS script in an ESM test file
const require = createRequire(import.meta.url);
const {
  buildAgentSkillsIndex,
  buildLegacySkillsIndex,
  buildAiCatalog,
} = require('./generate-skills-index.js');

const SKILLS = [
  {
    name: 'neon-postgres',
    title: 'Lakebase Postgres',
    description: 'Guides and best practices for Neon.',
    digest: 'sha256:abc123',
    files: ['SKILL.md'],
  },
  {
    name: 'neon-functions',
    description: 'Long-running serverless Node.js HTTP functions.',
    digest: 'sha256:def456',
    files: ['SKILL.md', 'references/sse.md'],
  },
];

describe('buildAgentSkillsIndex', () => {
  it('includes the agentskills.io 0.2.0 $schema', () => {
    const index = buildAgentSkillsIndex(SKILLS, '/.well-known/agent-skills/');
    expect(index.$schema).toBe('https://schemas.agentskills.io/discovery/0.2.0/schema.json');
  });

  it('includes all skills with required fields', () => {
    const index = buildAgentSkillsIndex(SKILLS, '/.well-known/agent-skills/');
    expect(index.skills).toHaveLength(2);
    for (const skill of index.skills) {
      expect(skill.name).toBeDefined();
      expect(skill.type).toBe('skill-md');
      expect(skill.description).toBeDefined();
      expect(skill.url).toBeDefined();
      expect(skill.digest).toMatch(/^sha256:[a-f0-9]{6,}$/);
    }
  });

  it('constructs root-relative urls with root prefix', () => {
    const index = buildAgentSkillsIndex(SKILLS, '/.well-known/agent-skills/');
    expect(index.skills[0].url).toBe('/.well-known/agent-skills/neon-postgres/SKILL.md');
    expect(index.skills[1].url).toBe('/.well-known/agent-skills/neon-functions/SKILL.md');
  });

  it('constructs /docs/-prefixed urls with docs prefix', () => {
    const index = buildAgentSkillsIndex(SKILLS, '/docs/.well-known/agent-skills/');
    expect(index.skills[0].url).toBe('/docs/.well-known/agent-skills/neon-postgres/SKILL.md');
    expect(index.skills[1].url).toBe('/docs/.well-known/agent-skills/neon-functions/SKILL.md');
  });

  it('preserves skill ordering from input array', () => {
    const index = buildAgentSkillsIndex(SKILLS, '/.well-known/agent-skills/');
    expect(index.skills[0].name).toBe('neon-postgres');
    expect(index.skills[1].name).toBe('neon-functions');
  });
});

describe('buildLegacySkillsIndex', () => {
  it('omits $schema (v0.1.0 format has no schema field)', () => {
    const index = buildLegacySkillsIndex(SKILLS);
    expect(index.$schema).toBeUndefined();
  });

  it('includes all skills with name, description, and every file', () => {
    const index = buildLegacySkillsIndex(SKILLS);
    expect(index.skills).toHaveLength(2);
    for (const skill of index.skills) {
      expect(skill.name).toBeDefined();
      expect(skill.description).toBeDefined();
    }
    expect(index.skills[0].files).toEqual(['SKILL.md']);
    expect(index.skills[1].files).toEqual(['SKILL.md', 'references/sse.md']);
  });

  it('lists every skill file, including the Postgres roles reference', () => {
    const index = buildLegacySkillsIndex([
      { ...SKILLS[0], files: ['SKILL.md', 'references/roles.md'] },
    ]);
    expect(index.skills[0].files).toEqual(['SKILL.md', 'references/roles.md']);
  });

  it.each(['public', 'public/docs'])('ships the Postgres roles reference in %s', (root) => {
    const index = require(`../../${root}/.well-known/skills/index.json`);
    const postgres = index.skills.find((skill) => skill.name === 'neon-postgres');
    expect(postgres.files).toContain('references/roles.md');
  });

  it('omits url and digest (not part of v0.1.0 format)', () => {
    const index = buildLegacySkillsIndex(SKILLS);
    for (const skill of index.skills) {
      expect(skill.url).toBeUndefined();
      expect(skill.digest).toBeUndefined();
      expect(skill.type).toBeUndefined();
    }
  });

  it('root and /docs/ variants produce identical output (url resolution is caller-side)', () => {
    const root = buildLegacySkillsIndex(SKILLS);
    const docs = buildLegacySkillsIndex(SKILLS);
    expect(root).toEqual(docs);
  });
});

describe('buildAiCatalog', () => {
  it('includes the spec version and host block', () => {
    const catalog = buildAiCatalog(SKILLS);
    expect(catalog.specVersion).toBe('1.0');
    expect(catalog.host.identifier).toBe('neon.com');
    expect(catalog.host.displayName).toBe('Neon');
  });

  it('leads with the static product and docs MCP server entries', () => {
    const catalog = buildAiCatalog(SKILLS);
    expect(catalog.entries[0]).toMatchObject({
      identifier: 'urn:air:neon.com:mcp:neon',
      type: 'application/mcp-server-card+json',
      url: 'https://neon.com/.well-known/mcp/server-card.json',
    });
    expect(catalog.entries[1]).toMatchObject({
      identifier: 'urn:air:neon.com:mcp:neon-docs',
      type: 'application/mcp-server-card+json',
      url: 'https://neon.com/.well-known/mcp/docs-server-card.json',
    });
  });

  it('generates one entry per skill after the MCP entries', () => {
    const catalog = buildAiCatalog(SKILLS);
    expect(catalog.entries).toHaveLength(SKILLS.length + 2);
  });

  it('derives each skill entry from the skill name and description', () => {
    const catalog = buildAiCatalog(SKILLS);
    const skillEntries = catalog.entries.slice(2);
    skillEntries.forEach((entry, i) => {
      expect(entry.identifier).toBe(`urn:air:neon.com:skill:${SKILLS[i].name}`);
      expect(entry.type).toBe('application/agent-skills+md');
      expect(entry.url).toBe(
        `https://neon.com/.well-known/agent-skills/${SKILLS[i].name}/SKILL.md`
      );
      expect(entry.description).toBe(SKILLS[i].description);
    });
  });

  it('gives every entry a displayName, falling back to the skill name', () => {
    const catalog = buildAiCatalog(SKILLS);
    expect(catalog.entries[0].displayName).toBe('Neon MCP Server');
    expect(catalog.entries[1].displayName).toBe('Neon Docs MCP Server');
    expect(catalog.entries[2].displayName).toBe('Lakebase Postgres');
    expect(catalog.entries[3].displayName).toBe('neon-functions');
  });

  it('every entry has exactly one of url/data (Level 1 conformance)', () => {
    const catalog = buildAiCatalog(SKILLS);
    for (const entry of catalog.entries) {
      const hasUrl = typeof entry.url === 'string';
      const hasData = entry.data !== undefined;
      expect(hasUrl !== hasData).toBe(true);
    }
  });
});
