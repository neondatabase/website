import { describe, it, expect } from 'vitest';

import {
  NEON_API_BASE_URL,
  buildAllLiveSnippets,
  buildBodyFromState,
  buildFetchSnippet,
  buildInitialPlaygroundState,
  buildLiveCliSnippet,
  buildLiveMcpSnippet,
  buildResolvedRequest,
  isMutatingMethod,
  validatePlaygroundInputs,
} from './api-ref-playground.mjs';

const sampleOperation = {
  operationId: 'createProjectBranch',
  method: 'POST',
  path: '/projects/{project_id}/branches',
  parameters: [
    { name: 'project_id', in: 'path', type: 'string', required: true, example: 'proj-123' },
    { name: 'dry_run', in: 'query', type: 'boolean', required: false, default: false },
    { name: 'limit', in: 'query', type: 'integer', required: false, minimum: 1, maximum: 100 },
  ],
  requestBody: {
    required: false,
    seed: {
      'branch.name': 'dev-branch',
      'endpoints.0.type': 'read_write',
    },
  },
  cli: {
    command: 'neon branches create',
    positionals: [],
    flags: [
      { name: 'project-id', type: 'string', required: true, apiEquiv: 'project_id' },
      {
        name: 'name',
        type: 'string',
        required: false,
        apiEquiv: 'branch.name',
        apiEquivIn: 'body',
      },
    ],
  },
  mcp: {
    tool: 'create_branch',
    arguments: [
      { name: 'project_id', required: true },
      { name: 'name', required: false },
    ],
  },
};

const sampleBodyTree = [
  {
    key: 'branch',
    type: 'object',
    required: false,
    children: [
      { key: 'name', type: 'string', required: true, minLength: 2, maxLength: 64 },
      { key: 'parent_id', type: 'string', required: false },
      {
        key: 'retention_hours',
        type: 'integer',
        required: false,
        min: 0,
        max: 24,
      },
      {
        key: 'tags',
        type: 'array',
        required: false,
      },
      {
        key: 'metadata',
        type: 'object',
        required: false,
        placeholder: '{"env":"dev"}',
      },
    ],
  },
];

describe('isMutatingMethod', () => {
  it('identifies mutating HTTP methods case-insensitively', () => {
    expect(isMutatingMethod('post')).toBe(true);
    expect(isMutatingMethod('PATCH')).toBe(true);
    expect(isMutatingMethod('DELETE')).toBe(true);
    expect(isMutatingMethod('PUT')).toBe(true);
    expect(isMutatingMethod('GET')).toBe(false);
    expect(isMutatingMethod('HEAD')).toBe(false);
  });
});

describe('buildInitialPlaygroundState', () => {
  it('initializes required parameters, defaults, examples, and body seeds', () => {
    const state = buildInitialPlaygroundState(sampleOperation, sampleBodyTree);

    expect(state.paramValues.project_id).toBe('proj-123');
    expect(state.paramValues.dry_run).toBe('false');
    expect(state.paramIncluded.has('project_id')).toBe(true);
    expect(state.paramIncluded.has('dry_run')).toBe(false);

    expect(state.bodyEdits['branch.name']).toBe('dev-branch');
    expect(state.bodyIncluded.has('branch.name')).toBe(true);
    expect(state.bodyIncluded.has('branch.parent_id')).toBe(false);
  });
});

describe('buildBodyFromState', () => {
  it('reconstructs nested JSON and coerces numbers, booleans, arrays, and objects', () => {
    const state = buildInitialPlaygroundState(sampleOperation, sampleBodyTree);
    state.bodyIncluded.add('branch.retention_hours');
    state.bodyEdits['branch.retention_hours'] = '12';
    state.bodyIncluded.add('branch.tags');
    state.bodyEdits['branch.tags'] = '["staging", "ci"]';
    state.bodyIncluded.add('branch.metadata');
    state.bodyEdits['branch.metadata'] = '{"owner":"team-a"}';

    const body = buildBodyFromState(sampleBodyTree, state.bodyEdits, state.bodyIncluded);

    expect(body).toEqual({
      branch: {
        name: 'dev-branch',
        retention_hours: 12,
        tags: ['staging', 'ci'],
        metadata: { owner: 'team-a' },
      },
    });
  });

  it('omits unchecked optional fields even if they have text', () => {
    const state = buildInitialPlaygroundState(sampleOperation, sampleBodyTree);
    state.bodyEdits['branch.parent_id'] = 'br-parent-1';

    const body = buildBodyFromState(sampleBodyTree, state.bodyEdits, state.bodyIncluded);
    expect(body).toEqual({
      branch: { name: 'dev-branch' },
    });
  });
});

describe('validatePlaygroundInputs', () => {
  it('returns no errors for valid inputs', () => {
    const state = buildInitialPlaygroundState(sampleOperation, sampleBodyTree);
    expect(validatePlaygroundInputs(sampleOperation, sampleBodyTree, state)).toEqual({});
  });

  it('flags missing required fields, out-of-range numbers, and invalid JSON', () => {
    const state = buildInitialPlaygroundState(sampleOperation, sampleBodyTree);
    state.paramValues.project_id = '';
    state.paramIncluded.add('limit');
    state.paramValues.limit = '999';
    state.bodyEdits['branch.name'] = 'a';
    state.bodyIncluded.add('branch.tags');
    state.bodyEdits['branch.tags'] = '{not an array}';

    const errors = validatePlaygroundInputs(sampleOperation, sampleBodyTree, state);

    expect(errors['param:project_id']).toBe('This field is required.');
    expect(errors['param:limit']).toBe('Maximum value is 100.');
    expect(errors['body:branch.name']).toBe('Must be at least 2 characters.');
    expect(errors['body:branch.tags']).toBe('Invalid JSON array.');
  });

  it('rejects non-integer values for integer fields', () => {
    const state = buildInitialPlaygroundState(sampleOperation, sampleBodyTree);
    state.bodyIncluded.add('branch.retention_hours');
    state.bodyEdits['branch.retention_hours'] = '4.5';

    const errors = validatePlaygroundInputs(sampleOperation, sampleBodyTree, state);
    expect(errors['body:branch.retention_hours']).toBe('Expected a whole integer.');
  });
});

describe('live snippet builders', () => {
  it('buildFetchSnippet includes resolved path, query params, method, and JSON body', () => {
    const snippet = buildFetchSnippet(
      sampleOperation,
      { project_id: 'proj-abc', dry_run: 'true' },
      new Set(['project_id', 'dry_run']),
      { branch: { name: 'preview' } }
    );

    expect(snippet).toContain(`${NEON_API_BASE_URL}/projects/proj-abc/branches?dry_run=true`);
    expect(snippet).toContain("method: 'POST'");
    expect(snippet).toContain('"name": "preview"');
  });

  it('buildLiveCliSnippet maps parameter and body edits onto CLI flags', () => {
    const cli = buildLiveCliSnippet(
      sampleOperation,
      { project_id: 'proj-xyz' },
      new Set(['project_id']),
      { branch: { name: 'qa-branch' } }
    );

    expect(cli).toContain('neon branches create');
    expect(cli).toContain('--project-id proj-xyz');
    expect(cli).toContain('--name qa-branch');
  });

  it('buildLiveMcpSnippet maps parameter and body fields into MCP JSON input', () => {
    const mcpRaw = buildLiveMcpSnippet(
      sampleOperation,
      { project_id: 'proj-xyz' },
      new Set(['project_id']),
      { branch: { name: 'qa-branch' } }
    );
    const parsed = JSON.parse(mcpRaw);

    expect(parsed).toEqual({
      tool: 'create_branch',
      input: {
        project_id: 'proj-xyz',
        name: 'qa-branch',
      },
    });
  });

  it('buildAllLiveSnippets returns synchronized curl, fetch, typescript, cli, and mcp snippets', () => {
    const snippets = buildAllLiveSnippets(
      sampleOperation,
      { project_id: 'proj-sync' },
      new Set(['project_id']),
      { branch: { name: 'sync-branch' } }
    );

    expect(snippets.curl).toContain('/projects/proj-sync/branches');
    expect(snippets.curl).toContain('"name":"sync-branch"');
    expect(snippets.fetch).toContain('/projects/proj-sync/branches');
    expect(snippets.typescript).toContain('raw.createProjectBranch');
    expect(snippets.typescript).toContain('proj-sync');
    expect(snippets.cli).toContain('--project-id proj-sync');
    expect(snippets.mcp).toContain('"project_id": "proj-sync"');
  });
});

describe('buildResolvedRequest', () => {
  it('constructs URL, headers, body, and tracks missing path params', () => {
    const okReq = buildResolvedRequest(
      sampleOperation,
      { project_id: 'proj-1', limit: '25' },
      new Set(['project_id', 'limit']),
      { branch: { name: 'feat' } },
      'neon_api_secret'
    );

    expect(okReq.missingPathParams).toEqual([]);
    expect(okReq.url).toBe(`${NEON_API_BASE_URL}/projects/proj-1/branches?limit=25`);
    expect(okReq.method).toBe('POST');
    expect(okReq.headers.Authorization).toBe('Bearer neon_api_secret');
    expect(okReq.headers['Content-Type']).toBe('application/json');
    expect(okReq.body).toBe('{"branch":{"name":"feat"}}');

    const missingReq = buildResolvedRequest(
      sampleOperation,
      { project_id: '' },
      new Set(['project_id']),
      {},
      ''
    );
    expect(missingReq.missingPathParams).toEqual(['project_id']);
    expect(missingReq.headers.Authorization).toBeUndefined();
    expect(missingReq.body).toBeUndefined();
  });
});
