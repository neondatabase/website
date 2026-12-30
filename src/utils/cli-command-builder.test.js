import { describe, it, expect } from 'vitest';

import schema from '../../scripts/docs-checks/neonctl/schema.json';

import {
  buildCliCommandString,
  buildInitialCliState,
  extractCommandSpec,
  shellQuote,
  validateCliState,
} from './cli-command-builder.mjs';

describe('shellQuote', () => {
  it('leaves safe shell tokens unquoted and quotes spaces or special chars', () => {
    expect(shellQuote('br-cool-forest-123')).toBe('br-cool-forest-123');
    expect(shellQuote('my branch')).toBe("'my branch'");
    expect(shellQuote("it's")).toBe("'it'\\''s'");
    expect(shellQuote('')).toBe("''");
  });
});

describe('extractCommandSpec against real schema.json', () => {
  it('extracts branches create with command and global options', () => {
    const spec = extractCommandSpec(schema, 'branches create');
    expect(spec).not.toBeNull();
    expect(spec.command).toBe('branches create');
    expect(spec.options.some((o) => o.name === 'name')).toBe(true);
    expect(spec.options.some((o) => o.name === 'project-id')).toBe(true);
    expect(spec.globalOptions.some((o) => o.name === 'output')).toBe(true);
  });

  it('extracts positional arguments for commands that require them', () => {
    const spec = extractCommandSpec(schema, 'branches delete');
    expect(spec).not.toBeNull();
    expect(spec.positionals.length).toBeGreaterThan(0);
  });

  it('returns null for unknown commands', () => {
    expect(extractCommandSpec(schema, 'does-not-exist')).toBeNull();
  });
});

describe('buildCliCommandString and validateCliState', () => {
  it('builds live single-line and multi-line commands with flags, quoting, and npx neonctl', () => {
    const spec = extractCommandSpec(schema, 'branches create');
    const state = buildInitialCliState(spec);

    state.optionValues.name = 'feature auth';
    state.includedOptions.add('name');
    state.optionValues['project-id'] = 'solitary-leaf-288182';
    state.includedOptions.add('project-id');
    state.optionValues.output = 'json';
    state.includedOptions.add('output');

    const cmd = buildCliCommandString(spec, state);
    expect(cmd).toContain('neon branches create');
    expect(cmd).toContain("--name 'feature auth'");
    expect(cmd).toContain('--project-id solitary-leaf-288182');
    expect(cmd).toContain('--output json');

    state.binary = 'npx neonctl';
    state.multiline = true;
    const npxCmd = buildCliCommandString(spec, state);
    expect(npxCmd).toMatch(/^npx neonctl branches create \\\n/);
  });

  it('uses --no-<flag> when a default-true global boolean is set to false', () => {
    const spec = extractCommandSpec(schema, 'branches list');
    const state = buildInitialCliState(spec);
    state.optionValues.analytics = 'false';
    state.includedOptions.add('analytics');

    expect(buildCliCommandString(spec, state)).toBe('neon branches list --no-analytics');
  });

  it('validates required positionals and choice enums', () => {
    const spec = extractCommandSpec(schema, 'branches delete');
    const state = buildInitialCliState(spec);
    const errors = validateCliState(spec, state);

    if (spec.positionals.some((p) => p.required)) {
      expect(Object.keys(errors).length).toBeGreaterThan(0);
    }

    state.optionValues.output = 'invalid-format';
    state.includedOptions.add('output');
    const choiceErrors = validateCliState(spec, state);
    expect(choiceErrors['opt:output']).toContain('Must be one of:');
  });
});
