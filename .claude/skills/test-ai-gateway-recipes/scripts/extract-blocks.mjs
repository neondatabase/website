#!/usr/bin/env node
/**
 * Discover and extract all fenced code blocks from Neon AI Gateway recipe docs.
 *
 * Default scope:
 *   - All *.md files in content/docs/ai-gateway/recipes/
 *
 * Usage:
 *   node extract-blocks.mjs [--out <dir>] [recipe-slug-or-path ...]
 *
 * Examples:
 *   node extract-blocks.mjs --out /tmp/ai-gw-test
 *   node extract-blocks.mjs --out /tmp/ai-gw-test tool-calling image-generation
 */

import fs from 'node:fs';
import path from 'node:path';

const RECIPES_DIR = 'content/docs/ai-gateway/recipes';

function parseArgs(argv) {
  let outDir = null;
  const filters = [];
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--out' && argv[i + 1]) {
      outDir = argv[i + 1];
      i += 1;
    } else if (argv[i].startsWith('--out=')) {
      outDir = argv[i].slice('--out='.length);
    } else if (!argv[i].startsWith('-')) {
      filters.push(argv[i]);
    }
  }
  return { outDir, filters };
}

function discoverFiles(repoRoot, filters) {
  const recipesAbs = path.join(repoRoot, RECIPES_DIR);
  const all = [];
  if (fs.existsSync(recipesAbs)) {
    for (const entry of fs.readdirSync(recipesAbs).sort()) {
      if (entry.endsWith('.md')) {
        all.push(path.join(RECIPES_DIR, entry));
      }
    }
  }

  if (filters.length === 0) return all;

  const selected = new Set();
  for (const raw of filters) {
    const clean = raw.replace(/\.md$/, '').replace(/^\/+/, '');
    const direct = path.isAbsolute(raw) ? path.relative(repoRoot, raw) : raw;
    if (fs.existsSync(path.join(repoRoot, direct)) && direct.endsWith('.md')) {
      selected.add(direct);
      continue;
    }
    for (const candidate of all) {
      const slug = path.basename(candidate, '.md');
      if (slug === clean || candidate === raw || candidate === `${clean}.md`) {
        selected.add(candidate);
      }
    }
  }
  return [...selected].sort();
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

function classifyBlock({ lang, meta, code }) {
  const trimmed = code.trim();
  const lines = trimmed.split('\n').map((l) => l.trim()).filter(Boolean);

  if (lang === 'json') return 'static-json';
  if (lang === 'sql') return 'sql';
  if (lang === 'yaml' || lang === 'yml') {
    if (/promptfoo/i.test(meta) || /^providers:/m.test(trimmed)) return 'promptfoo-yaml';
    return 'fragment';
  }
  if (lang === 'text' || lang === '') return 'fragment';

  if (lang === 'bash' || lang === 'sh' || lang === 'shell') {
    if (lines.every((l) => /^(npm|pnpm|yarn)\s+(install|add)\b|^(pip|pip3)\s+install\b|^uv\s+add\b|^#/.test(l))) {
      return 'install';
    }
    if (lines.every((l) => /^[A-Z][A-Z0-9_]*=/.test(l) || l.startsWith('#'))) {
      return 'env-template';
    }
    if (/\bcurl\b/.test(trimmed)) return 'curl';
    if (/\b(neon|psql|npx|python|\.venv\/bin\/python|DOTENV_CONFIG_PATH)\b/.test(trimmed)) {
      return 'cli';
    }
    return 'fragment';
  }

  if (lang === 'ts' || lang === 'typescript') {
    if (/\bfetch\(\s*['"]https:\/\/example\.com\//.test(trimmed)) return 'fragment';
    const hasImport = /^\s*import\s+/m.test(trimmed);
    const hasCall = /\b(await|console\.log|process\.stdout|main\(|run\()/.test(trimmed);
    if (hasImport && hasCall) return 'runnable-ts';
    if (hasImport || /^\s*(async\s+)?function\s+/m.test(trimmed)) return 'fragment';
    return 'fragment';
  }

  if (lang === 'python' || lang === 'py') {
    if (/\b(?:requests\.get|httpx\.get|urlopen)\(\s*['"]https:\/\/example\.com\//.test(trimmed)) {
      return 'fragment';
    }
    const hasImport = /^\s*(import|from)\s+/m.test(trimmed);
    const hasExec = /\b(print\(|with\s+open|client\.|asyncio\.run|if\s+__name__)\b/.test(trimmed);
    if (hasImport && hasExec) return 'runnable-py';
    return 'fragment';
  }

  return 'fragment';
}

function parseMarkdown(filePath, content) {
  const lines = content.split('\n');
  const blocks = [];
  let section = '';
  let inCodeTabs = false;
  let tabLabels = [];
  let tabIndex = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    const hMatch = line.match(/^#{2,3}\s+(.+?)\s*$/);
    if (hMatch) {
      section = hMatch[1].replace(/\s*\(#[^)]+\)\s*$/, '').trim();
    }

    const tabsMatch = line.match(/<CodeTabs\s+labels=\{(\[[^\]]+\])\}/);
    if (tabsMatch) {
      try {
        tabLabels = JSON.parse(tabsMatch[1].replace(/'/g, '"'));
      } catch {
        tabLabels = [];
      }
      inCodeTabs = true;
      tabIndex = 0;
    }
    if (line.includes('</CodeTabs>')) {
      inCodeTabs = false;
      tabLabels = [];
      tabIndex = 0;
    }

    const fenceMatch = line.match(/^```(\S*)(.*)$/);
    if (fenceMatch) {
      const lang = fenceMatch[1].toLowerCase();
      const meta = fenceMatch[2].trim();
      const startLine = i + 1;
      const bodyLines = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith('```')) {
        bodyLines.push(lines[i]);
        i += 1;
      }
      const endLine = i + 1;
      const code = bodyLines.join('\n');
      const tabLabel = inCodeTabs ? (tabLabels[tabIndex] ?? null) : null;
      if (inCodeTabs) tabIndex += 1;

      const filenameMatch = meta.match(/filename="([^"]+)"/);
      const kind = classifyBlock({ lang, meta, code });

      blocks.push({
        index: blocks.length + 1,
        file: filePath,
        startLine,
        endLine,
        section,
        tabLabel,
        lang,
        filename: filenameMatch ? filenameMatch[1] : null,
        kind,
        code,
      });
    }
  }

  return blocks;
}

function extensionFor(block) {
  if (block.filename) return null;
  switch (block.lang) {
    case 'ts':
    case 'typescript':
      return '.ts';
    case 'python':
    case 'py':
      return '.py';
    case 'bash':
    case 'sh':
    case 'shell':
      return '.sh';
    case 'sql':
      return '.sql';
    case 'yaml':
    case 'yml':
      return '.yaml';
    case 'json':
      return '.json';
    default:
      return '.txt';
  }
}

function extractModels(text) {
  const pattern =
    /\b(?:gpt-[0-9][a-z0-9.-]*|claude-[a-z0-9.-]+|gemini-[0-9][a-z0-9.-]*|glm-[0-9][a-z0-9.-]*|grok-[0-9][a-z0-9.-]*|kimi-[a-z0-9.-]+|llama-[0-9a-z.-]+|gemma-[0-9][a-z0-9.-]*|qwen[0-9][a-z0-9.-]*|bge-[a-z0-9.-]+|gte-[a-z0-9.-]+|typesafeai-[a-z0-9.-]+|openjev-[a-z0-9.-]+)\b/g;
  const ignore = new Set([
    'gemini-models-one-base-url',
    'gpt-5-mini-vs-gpt-5-4',
  ]);
  const found = new Set();
  for (const m of text.matchAll(pattern)) {
    const id = m[0].replace(/\.$/, '');
    if (!ignore.has(id) && !id.includes('..')) {
      found.add(id);
    }
  }
  return [...found].sort();
}

function main() {
  const { outDir, filters } = parseArgs(process.argv.slice(2));
  const repoRoot = process.cwd();
  const files = discoverFiles(repoRoot, filters);

  if (files.length === 0) {
    console.error('No matching recipe files found.');
    process.exit(1);
  }

  const npmPackages = new Set();
  const pipPackages = new Set();
  const allModels = new Set();
  const recipes = [];

  for (const relPath of files) {
    const content = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
    const slug = path.basename(relPath, '.md');
    const blocks = parseMarkdown(relPath, content);
    const models = extractModels(content);
    for (const m of models) allModels.add(m);

    const envs = [
      ...new Set(
        [...content.matchAll(/\b(NEON_[A-Z0-9_]+|DATABASE_URL|AWS_[A-Z0-9_]+|USER_ID|MAX_OUTPUT_TOKENS|DOTENV_CONFIG_PATH)\b/g)].map(
          (m) => m[1]
        )
      ),
    ].sort();

    for (const inlineMatch of content.matchAll(/`(npm\s+install\s+[^`]+|pip3?\s+install\s+[^`]+)`/g)) {
      const cmd = inlineMatch[1];
      const npmMatch = cmd.match(/npm\s+install\s+(?:-D\s+)?(.+)/);
      if (npmMatch) {
        for (const tok of npmMatch[1].trim().split(/\s+/)) {
          if (!tok.startsWith('-')) npmPackages.add(tok);
        }
      }
      const pipMatch = cmd.match(/pip3?\s+install\s+(.+)/);
      if (pipMatch) {
        for (const tok of pipMatch[1].trim().split(/\s+/)) {
          if (!tok.startsWith('-')) pipPackages.add(tok.replace(/^["']|["']$/g, ''));
        }
      }
    }

    for (const b of blocks) {
      if (b.kind === 'install') {
        for (const line of b.code.split('\n')) {
          const npmMatch = line.match(/npm\s+install\s+(?:-D\s+)?(.+)/);
          if (npmMatch) {
            for (const tok of npmMatch[1].trim().split(/\s+/)) {
              if (!tok.startsWith('-')) npmPackages.add(tok);
            }
          }
          const pipMatch = line.match(/pip3?\s+install\s+(.+)/);
          if (pipMatch) {
            for (const tok of pipMatch[1].trim().split(/\s+/)) {
              if (!tok.startsWith('-')) pipPackages.add(tok.replace(/^["']|["']$/g, ''));
            }
          }
        }
      }

      if (outDir) {
        const recipeOut = path.join(outDir, 'extracted', slug);
        fs.mkdirSync(recipeOut, { recursive: true });
        const ext = extensionFor(b);
        const labelPart = b.tabLabel ? `-${slugify(b.tabLabel)}` : '';
        const secPart = b.section ? `-${slugify(b.section)}` : '';
        const fileName =
          b.filename ?? `${String(b.index).padStart(2, '0')}-${b.kind}${secPart}${labelPart}${ext}`;
        const outPath = path.join(recipeOut, fileName);
        fs.writeFileSync(outPath, `${b.code}\n`, 'utf8');
        b.extractedPath = outPath;
      }
    }

    const counts = {};
    for (const b of blocks) {
      counts[b.kind] = (counts[b.kind] || 0) + 1;
    }

    recipes.push({
      slug,
      file: relPath,
      envs,
      models,
      counts,
      blocks: blocks.map(({ code: _code, ...meta }) => meta),
    });
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    repoRoot,
    recipeCount: recipes.length,
    npmPackages: [...npmPackages].sort(),
    pipPackages: [...pipPackages].sort(),
    models: [...allModels].sort(),
    recipes,
  };

  if (outDir) {
    fs.mkdirSync(outDir, { recursive: true });
    const manifestPath = path.join(outDir, 'manifest.json');
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
    console.log(`Wrote manifest to ${manifestPath}`);
  }

  console.log(`Discovered ${recipes.length} recipe file(s):`);
  for (const r of recipes) {
    const summary = Object.entries(r.counts)
      .map(([k, v]) => `${k}:${v}`)
      .join(', ');
    console.log(`  - ${r.slug} (${r.file}): ${summary}`);
  }
  console.log(`npm packages (${manifest.npmPackages.length}): ${manifest.npmPackages.join(' ')}`);
  console.log(`pip packages (${manifest.pipPackages.length}): ${manifest.pipPackages.join(' ')}`);
  console.log(`models referenced (${manifest.models.length}): ${manifest.models.join(', ')}`);
}

main();
