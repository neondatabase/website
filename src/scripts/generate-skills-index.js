#!/usr/bin/env node
/**
 * Generate skill discovery index files from local SKILL.md files.
 *
 * Scans public/docs/ai/skills/ for skill directories, parses frontmatter,
 * computes SHA-256 digests, and writes all four discovery index files:
 *
 *   public/.well-known/agent-skills/index.json      agentskills.io 0.2.0
 *   public/docs/.well-known/agent-skills/index.json  same, /docs/ path variant
 *   public/.well-known/skills/index.json             v0.1.0 (npx skills CLI)
 *   public/docs/.well-known/skills/index.json        same, /docs/ path variant
 *
 * A skill with files beyond SKILL.md (references/, scripts/) is listed as
 * type "archive" and packed into public/.well-known/agent-skills/<name>.tar.gz,
 * as the discovery spec requires, so installers get the files SKILL.md links to.
 * The v0.1.0 index lists every file instead.
 *
 * The url fields in the agent-skills index differ between variants because the
 * npx skills CLI resolves urls against the base URL passed to it. Root-relative
 * urls work for "npx skills add https://neon.com"; /docs/-prefixed urls work
 * for "npx skills add https://neon.com/docs". Both are served, so both work.
 *
 * Also reads config/skills.json for the "primary" field to determine which
 * skill the /skill.md root alias should point to.
 *
 * Runs in postbuild (generate only, no network). Run manually with:
 *   node src/scripts/generate-skills-index.js
 */

const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');
const zlib = require('zlib');

const matter = require('gray-matter');

const ROOT_DIR = path.resolve(__dirname, '../../');
const SKILLS_DIR = path.resolve(__dirname, '../../public/docs/ai/skills');
const CONFIG_PATH = path.resolve(__dirname, '../../config/skills.json');
const PUBLIC_DIR = path.resolve(__dirname, '../../public');
const ARCHIVE_DIR = path.join(PUBLIC_DIR, '.well-known/agent-skills');
// The AI Catalog is served by a force-static route handler (so it can set the
// application/ai-catalog+json media type). That handler imports this generated
// JSON, so the catalog's skill entries stay in sync with the published skills.
const AI_CATALOG_PATH = path.resolve(__dirname, '../app/.well-known/ai-catalog.json/catalog.json');

const SCHEMA_0_2_0 = 'https://schemas.agentskills.io/discovery/0.2.0/schema.json';

// AI Catalog (https://ai-catalog.io/) static scaffolding. The host block and the
// non-skill MCP server entries (product and docs) are stable; the skill entries are
// generated from the same SKILL.md frontmatter as the agent-skills index, so
// descriptions match.
const AI_CATALOG_HOST = {
  displayName: 'Neon',
  identifier: 'neon.com',
  documentationUrl: 'https://neon.com/docs',
  logoUrl: 'https://neon.com/brand/neon-logomark-dark-color.svg',
};

const AI_CATALOG_MCP_ENTRY = {
  identifier: 'urn:air:neon.com:mcp:neon',
  displayName: 'Neon MCP Server',
  type: 'application/mcp-server-card+json',
  url: 'https://neon.com/.well-known/mcp/server-card.json',
  description:
    'Neon MCP server for managing Neon Postgres projects, branches, databases, and running SQL from AI agents and MCP clients.',
  tags: ['postgres', 'database', 'mcp', 'neon'],
};

const AI_CATALOG_DOCS_MCP_ENTRY = {
  identifier: 'urn:air:neon.com:mcp:neon-docs',
  displayName: 'Neon Docs MCP Server',
  type: 'application/mcp-server-card+json',
  url: 'https://neon.com/.well-known/mcp/docs-server-card.json',
  description: 'Search and read Neon documentation over MCP. No authentication required.',
  tags: ['docs', 'documentation', 'mcp', 'neon'],
};

const AI_CATALOG_SKILL_BASE_URL = 'https://neon.com/.well-known/agent-skills/';

// Every file in a skill directory, as { path, mode, data } with a POSIX path
// relative to the skill root, sorted so the archive bytes are reproducible.
async function readSkillFiles(dir, prefix = '') {
  const files = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await readSkillFiles(abs, rel)));
    } else if (entry.isFile()) {
      const { mode } = await fs.stat(abs);
      files.push({ path: rel, mode: mode & 0o111 ? 0o755 : 0o644, data: await fs.readFile(abs) });
    }
  }
  return files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

function writeOctal(header, offset, length, value) {
  header.write(value.toString(8).padStart(length - 1, '0') + '\0', offset, length, 'ascii');
}

// A ustar archive with zeroed owner and mtime, so it depends only on the files.
function buildSkillTar(files) {
  const blocks = [];
  for (const file of files) {
    if (Buffer.byteLength(file.path) > 100) {
      throw new Error(`Skill file path over 100 bytes can't go in a ustar header: ${file.path}`);
    }
    const header = Buffer.alloc(512);
    header.write(file.path, 0, 100, 'utf-8');
    writeOctal(header, 100, 8, file.mode);
    writeOctal(header, 108, 8, 0);
    writeOctal(header, 116, 8, 0);
    writeOctal(header, 124, 12, file.data.length);
    writeOctal(header, 136, 12, 0);
    header.fill(' ', 148, 156);
    header.write('0', 156, 1, 'ascii');
    header.write('ustar\0', 257, 6, 'ascii');
    header.write('00', 263, 2, 'ascii');
    let checksum = 0;
    for (const byte of header) checksum += byte;
    header.write(checksum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii');
    blocks.push(header, file.data, Buffer.alloc((512 - (file.data.length % 512)) % 512));
  }
  blocks.push(Buffer.alloc(1024));
  return Buffer.concat(blocks);
}

function buildSkillArchive(files) {
  const gzip = zlib.gzipSync(buildSkillTar(files), { level: 9 });
  // zlib stamps the build platform into the gzip header's OS byte; use 255
  // ("unknown") so the archive is byte-identical on macOS and Linux.
  gzip[9] = 0xff;
  return gzip;
}

function sha256(data) {
  return 'sha256:' + crypto.createHash('sha256').update(data).digest('hex');
}

async function loadConfig() {
  try {
    return JSON.parse(await fs.readFile(CONFIG_PATH, 'utf-8'));
  } catch {
    console.warn('Warning: could not read config/skills.json; scanning all skill directories');
    return { primary: null, skills: [] };
  }
}

async function discoverSkills(configSkillNames) {
  let entries;
  try {
    entries = await fs.readdir(SKILLS_DIR, { withFileTypes: true });
  } catch {
    throw new Error(`Skills directory not found: ${SKILLS_DIR}. Run "npm run sync:skills" first.`);
  }

  const skillDirs = entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    // If config has a skills list, respect its ordering; otherwise use filesystem order
    .sort((a, b) => {
      if (configSkillNames.length === 0) return a.localeCompare(b);
      const ia = configSkillNames.indexOf(a);
      const ib = configSkillNames.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });

  const skills = [];

  for (const name of skillDirs) {
    const skillMdPath = path.join(SKILLS_DIR, name, 'SKILL.md');
    let content;
    try {
      content = await fs.readFile(skillMdPath);
    } catch {
      console.warn(`  Warning: no SKILL.md found for "${name}" — skipping`);
      continue;
    }

    const { data: frontmatter, content: body } = matter(content);

    if (!frontmatter.name || !frontmatter.description) {
      console.warn(
        `  Warning: SKILL.md for "${name}" missing name or description frontmatter — skipping`
      );
      continue;
    }

    // Normalize multi-line YAML strings to a single line
    const description = String(frontmatter.description).replace(/\s+/g, ' ').trim();

    // The SKILL.md H1 is the human-readable title (AI Catalog `displayName`)
    const title = body.match(/^# (.+)$/m)?.[1].trim() || frontmatter.name;

    const files = await readSkillFiles(path.join(SKILLS_DIR, name));
    const archive = files.length > 1 ? buildSkillArchive(files) : null;

    skills.push({
      name: frontmatter.name,
      title,
      description,
      type: archive ? 'archive' : 'skill-md',
      digest: sha256(archive ?? content),
      files: files.map((file) => file.path),
      archive,
    });
  }

  return skills;
}

function buildAgentSkillsIndex(skills, urlPrefix) {
  return {
    $schema: SCHEMA_0_2_0,
    skills: skills.map(({ name, type, description, digest }) => ({
      name,
      type,
      description,
      url: type === 'archive' ? `${urlPrefix}${name}.tar.gz` : `${urlPrefix}${name}/SKILL.md`,
      digest,
    })),
  };
}

function buildLegacySkillsIndex(skills) {
  return {
    skills: skills.map(({ name, description, files }) => ({
      name,
      description,
      files,
    })),
  };
}

function buildAiCatalog(skills) {
  return {
    specVersion: '1.0',
    host: AI_CATALOG_HOST,
    entries: [
      AI_CATALOG_MCP_ENTRY,
      AI_CATALOG_DOCS_MCP_ENTRY,
      ...skills.map(({ name, title, description }) => ({
        identifier: `urn:air:neon.com:skill:${name}`,
        displayName: title || name,
        type: 'application/agent-skills+md',
        url: `${AI_CATALOG_SKILL_BASE_URL}${name}/SKILL.md`,
        description,
      })),
    ],
  };
}

async function writeJson(outputPath, data) {
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, JSON.stringify(data, null, 2) + '\n', 'utf-8');
  const rel = path.relative(ROOT_DIR, outputPath).replace(/\\/g, '/');
  console.log(`  ✓ ${rel}`);
}

// Writes each archive skill's <name>.tar.gz and deletes archives for skills that
// were removed or no longer have files beyond SKILL.md.
async function writeArchives(skills) {
  await fs.mkdir(ARCHIVE_DIR, { recursive: true });
  const current = new Set();
  for (const { name, archive } of skills) {
    if (!archive) continue;
    const fileName = `${name}.tar.gz`;
    current.add(fileName);
    await fs.writeFile(path.join(ARCHIVE_DIR, fileName), archive);
    console.log(`  ✓ ${path.relative(ROOT_DIR, path.join(ARCHIVE_DIR, fileName))}`);
  }
  for (const fileName of await fs.readdir(ARCHIVE_DIR)) {
    if (fileName.endsWith('.tar.gz') && !current.has(fileName)) {
      await fs.rm(path.join(ARCHIVE_DIR, fileName));
      console.log(`  ✗ removed stale ${fileName}`);
    }
  }
}

async function main() {
  const config = await loadConfig();
  const configSkillNames = (config.skills || []).map((s) => s.name);

  console.log('Generating skill discovery index files...\n');

  const skills = await discoverSkills(configSkillNames);

  if (skills.length === 0) {
    console.error('No valid skills found. Run "npm run sync:skills" first.');
    process.exit(1);
  }

  console.log(`Found ${skills.length} skill(s): ${skills.map((s) => s.name).join(', ')}\n`);

  await writeArchives(skills);

  // agentskills.io 0.2.0 — site root (url is root-relative)
  await writeJson(
    path.join(PUBLIC_DIR, '.well-known/agent-skills/index.json'),
    buildAgentSkillsIndex(skills, '/.well-known/agent-skills/')
  );

  // agentskills.io 0.2.0 — /docs/ path variant (url is /docs/-prefixed)
  await writeJson(
    path.join(PUBLIC_DIR, 'docs/.well-known/agent-skills/index.json'),
    buildAgentSkillsIndex(skills, '/docs/.well-known/agent-skills/')
  );

  // v0.1.0 legacy format (used by npx skills CLI) — site root
  await writeJson(
    path.join(PUBLIC_DIR, '.well-known/skills/index.json'),
    buildLegacySkillsIndex(skills)
  );

  // v0.1.0 legacy format — /docs/ path variant
  await writeJson(
    path.join(PUBLIC_DIR, 'docs/.well-known/skills/index.json'),
    buildLegacySkillsIndex(skills)
  );

  // AI Catalog (ai-catalog.io) — consumed by the force-static route handler
  await writeJson(AI_CATALOG_PATH, buildAiCatalog(skills));

  if (config.primary) {
    const primaryExists = skills.some((s) => s.name === config.primary);
    if (!primaryExists) {
      console.warn(
        `\nWarning: primary skill "${config.primary}" from config/skills.json was not found in skills directory.`
      );
      console.warn('Update config/skills.json or run "npm run sync:skills" to fetch it.');
    } else {
      console.log(
        `\nPrimary skill: ${config.primary} (used by /skill.md and /docs/skill.md aliases)`
      );
    }
  }

  console.log('\nDone.');
}

// Only run main() when invoked directly. Without this gate, importing the
// module (e.g. from generate-skills-index.test.js to grab the exported
// helpers) re-triggers main(), which races the test worker shutdown and can
// truncate one of the 4 output files to 0 bytes.
if (require.main === module) {
  main().catch((err) => {
    console.error('Error:', err.message);
    process.exit(1);
  });
}

// Export pure helpers for testing
module.exports = {
  buildAgentSkillsIndex,
  buildLegacySkillsIndex,
  buildAiCatalog,
  buildSkillTar,
  readSkillFiles,
};
