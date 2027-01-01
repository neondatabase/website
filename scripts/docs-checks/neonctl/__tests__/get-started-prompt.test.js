import { createRequire } from 'module';
import path from 'path';

import { describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);

const { extractFromFile } = require('../extract-examples.js');
const { loadSchema } = require('../schema.js');
const { validate } = require('../validate.js');

const REPO_ROOT = path.join(import.meta.dirname, '..', '..', '..', '..');
const PROMPT_DIR = path.join(REPO_ROOT, 'public', 'get-started');
const PROMPT = path.join(PROMPT_DIR, 'prompt.md');

// The console hands this prompt to coding agents, and the default validation
// only scans content/, so its commands are checked here.
describe('get-started prompt', () => {
  const commands = extractFromFile(PROMPT)
    .filter((inv) => inv.source === 'fenced')
    .map((inv) => inv.argv);

  it('uses real neon commands and options', () => {
    const { errors } = validate({ root: PROMPT_DIR, schema: loadSchema() });

    expect(errors.map((e) => `${e.line}: ${e.message}`)).toEqual([]);
  });

  it('selects services and a region for new projects without overriding branch seeding', () => {
    const init = commands.filter(([command]) => command === 'init');
    const create = init.find((args) => args.includes('--project-name'));
    const link = init.find((args) => args.includes('--project-id'));

    expect(create).toEqual(
      expect.arrayContaining([
        '-y',
        '--org-id',
        '--region-id',
        '<region-id>',
        '--services',
        '<services>',
      ])
    );
    expect(link).toContain('-y');
    expect(link).not.toContain('--services');
  });

  it('requests the configured services before pulling the Claimable environment', () => {
    const config = commands.findIndex(([cmd, sub]) => cmd === 'config' && sub === 'init');
    const claim = commands.findIndex(([cmd, sub]) => cmd === 'claim' && sub === 'create');
    const pull = commands.findIndex(([cmd, sub]) => cmd === 'env' && sub === 'pull');

    expect(commands[config]).toEqual(['config', 'init', '--services', '<services>']);
    expect(commands[claim]).toEqual(
      expect.arrayContaining(['--region-id', '<region-id>', '--no-env-pull'])
    );
    expect(config).toBeLessThan(claim);
    expect(claim).toBeLessThan(pull);
  });

  it('creates a separate branch with neon checkout --create', () => {
    expect(commands.filter(([cmd]) => cmd === 'checkout')).toContainEqual(
      expect.arrayContaining(['--create'])
    );
  });

  it('previews changes before applying them without prompts or blanket approval', () => {
    const plan = commands.findIndex(([cmd, sub]) => cmd === 'config' && sub === 'plan');
    const deploy = commands.findIndex(([cmd]) => cmd === 'deploy');

    expect(plan).toBeGreaterThanOrEqual(0);
    expect(deploy).toBeGreaterThan(plan);
    expect(commands[deploy]).toEqual(['deploy', '-o', 'json']);
  });
});
