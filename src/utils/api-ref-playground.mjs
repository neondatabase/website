// Pure helpers for the interactive API Reference Playground ("Try It" mode).
// Framework-free so they can be unit-tested in Node.js and reused across UI components.

import { buildCliCommand, buildCurl, buildTs } from './api-ref.mjs';

export const NEON_API_BASE_URL = 'https://console.neon.tech/api/v2';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isMutatingMethod(method) {
  return MUTATING_METHODS.has(String(method ?? '').toUpperCase());
}

function getLeafNodes(tree, prefix = '', ancestorsRequired = true) {
  const leaves = [];
  for (const node of tree ?? []) {
    const path = prefix ? `${prefix}.${node.key}` : node.key;
    const pathRequired = ancestorsRequired && !!node.required;
    if (node.children?.length > 0 && node.type !== 'array') {
      leaves.push(...getLeafNodes(node.children, path, pathRequired));
    } else {
      leaves.push({ path, node: { ...node, required: pathRequired } });
    }
  }
  return leaves;
}

function isFreeFormJsonNode(node) {
  return (
    node.type === 'array' ||
    (node.type === 'object' && (!node.children || node.children.length === 0))
  );
}

function formatInitialFieldValue(node, seedValue) {
  if (seedValue !== undefined) {
    if (isFreeFormJsonNode(node) && typeof seedValue === 'object' && seedValue !== null) {
      return JSON.stringify(seedValue, null, 2);
    }
    return String(seedValue);
  }
  if (node.value !== undefined) return String(node.value);
  if (node.placeholder !== undefined && node.required) return String(node.placeholder);
  return '';
}

/**
 * Initializes playground form state from an operation's parameters, requestBody seed,
 * and parsed bodyTree.
 */
export function buildInitialPlaygroundState(operation, bodyTree = []) {
  const paramValues = {};
  const paramIncluded = new Set();

  for (const param of operation?.parameters ?? []) {
    if (param.required) {
      paramIncluded.add(param.name);
    }
    if (param.default !== undefined && param.default !== null) {
      paramValues[param.name] = String(param.default);
      if (param.required) paramIncluded.add(param.name);
    } else if (param.example !== undefined && param.example !== null) {
      paramValues[param.name] = String(param.example);
      if (param.required) paramIncluded.add(param.name);
    } else {
      paramValues[param.name] = '';
    }
  }

  const seed = operation?.requestBody?.seed ?? {};
  const bodyEdits = {};
  const bodyIncluded = new Set();

  for (const { path, node } of getLeafNodes(bodyTree)) {
    const seedValue = seed[path];
    const hasSeed = seedValue !== undefined;
    if (node.required || hasSeed) {
      bodyIncluded.add(path);
    }
    bodyEdits[path] = formatInitialFieldValue(node, seedValue);
  }

  return {
    paramValues,
    paramIncluded,
    bodyEdits,
    bodyIncluded,
  };
}

function coerceScalarValue(rawValue, node) {
  const trimmed = typeof rawValue === 'string' ? rawValue.trim() : String(rawValue ?? '').trim();
  if (trimmed === '') return { ok: true, empty: true, value: undefined };

  if (node.type === 'integer' || node.type === 'number') {
    const num = Number(trimmed);
    if (!Number.isFinite(num)) {
      return { ok: false, error: `Expected a valid ${node.type}.` };
    }
    if (node.type === 'integer' && !Number.isInteger(num)) {
      return { ok: false, error: 'Expected a whole integer.' };
    }
    return { ok: true, empty: false, value: num };
  }

  if (node.type === 'boolean') {
    if (trimmed === 'true') return { ok: true, empty: false, value: true };
    if (trimmed === 'false') return { ok: true, empty: false, value: false };
    return { ok: false, error: 'Expected "true" or "false".' };
  }

  if (isFreeFormJsonNode(node)) {
    try {
      const parsed = JSON.parse(trimmed);
      if (node.type === 'array' && !Array.isArray(parsed)) {
        return { ok: false, error: 'Expected a JSON array (e.g. ["item"]).' };
      }
      if (
        node.type === 'object' &&
        (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed))
      ) {
        return { ok: false, error: 'Expected a JSON object (e.g. {"key": "value"}).' };
      }
      return { ok: true, empty: false, value: parsed };
    } catch {
      return {
        ok: false,
        error: node.type === 'array' ? 'Invalid JSON array.' : 'Invalid JSON object.',
      };
    }
  }

  return { ok: true, empty: false, value: rawValue };
}

function setNestedValue(target, path, value) {
  const parts = path.split('.');
  let cursor = target;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (typeof cursor[key] !== 'object' || cursor[key] === null || Array.isArray(cursor[key])) {
      cursor[key] = {};
    }
    cursor = cursor[key];
  }
  cursor[parts[parts.length - 1]] = value;
}

/**
 * Builds the JSON request body from the bodyTree and current form state.
 * Unchecked optional fields and empty optional fields are omitted.
 */
export function buildBodyFromState(bodyTree = [], bodyEdits = {}, bodyIncluded = new Set()) {
  const result = {};

  for (const { path, node } of getLeafNodes(bodyTree)) {
    const included = node.required || bodyIncluded.has(path);
    if (!included) continue;

    const raw = bodyEdits[path];
    const coerced = coerceScalarValue(raw, node);
    if (!coerced.ok || coerced.empty) continue;

    setNestedValue(result, path, coerced.value);
  }

  return result;
}

function validateConstraint(val, schema, isEmpty) {
  if (isEmpty) {
    return schema.required ? 'This field is required.' : null;
  }

  const type = schema.type ?? 'string';
  if (type === 'integer' || type === 'number') {
    const num = typeof val === 'number' ? val : Number(val);
    if (!Number.isFinite(num)) return `Must be a valid ${type}.`;
    if (type === 'integer' && !Number.isInteger(num)) return 'Must be a whole integer.';
    if (schema.min !== undefined && num < schema.min) return `Minimum value is ${schema.min}.`;
    if (schema.minimum !== undefined && num < schema.minimum) {
      return `Minimum value is ${schema.minimum}.`;
    }
    if (schema.max !== undefined && num > schema.max) return `Maximum value is ${schema.max}.`;
    if (schema.maximum !== undefined && num > schema.maximum) {
      return `Maximum value is ${schema.maximum}.`;
    }
  }

  if (type === 'string') {
    const str = String(val);
    if (schema.minLength !== undefined && str.length < schema.minLength) {
      return `Must be at least ${schema.minLength} characters.`;
    }
    if (schema.maxLength !== undefined && str.length > schema.maxLength) {
      return `Must be at most ${schema.maxLength} characters.`;
    }
  }

  if (schema.enum?.length) {
    const allowed = schema.enum.map(String);
    if (!allowed.includes(String(val))) {
      return `Must be one of: ${allowed.join(', ')}.`;
    }
  }

  return null;
}

/**
 * Validates all active parameters and body fields, returning a map of { [fieldKey]: errorMessage }.
 */
export function validatePlaygroundInputs(operation, bodyTree = [], state = {}) {
  const errors = {};
  const paramValues = state.paramValues ?? {};
  const paramIncluded = state.paramIncluded ?? new Set();
  const bodyEdits = state.bodyEdits ?? {};
  const bodyIncluded = state.bodyIncluded ?? new Set();

  for (const param of operation?.parameters ?? []) {
    const included = param.required || paramIncluded.has(param.name);
    if (!included) continue;

    const raw = paramValues[param.name] ?? '';
    const trimmed = String(raw).trim();
    const err = validateConstraint(raw, param, trimmed === '');
    if (err) errors[`param:${param.name}`] = err;
  }

  for (const { path, node } of getLeafNodes(bodyTree)) {
    const included = node.required || bodyIncluded.has(path);
    if (!included) continue;

    const raw = bodyEdits[path] ?? '';
    const coerced = coerceScalarValue(raw, node);
    if (!coerced.ok) {
      errors[`body:${path}`] = coerced.error;
      continue;
    }

    const err = validateConstraint(coerced.value, node, coerced.empty);
    if (err) errors[`body:${path}`] = err;
  }

  return errors;
}

function activeParamValues(operation, paramValues, paramIncluded) {
  const active = {};
  for (const param of operation?.parameters ?? []) {
    const val = paramValues?.[param.name];
    const isIncluded = param.required || paramIncluded?.has(param.name);
    if (isIncluded && val !== undefined && String(val).trim() !== '') {
      active[param.name] = String(val).trim();
    }
  }
  return active;
}

/**
 * Generates a live JavaScript fetch() snippet reflecting the current playground inputs.
 */
export function buildFetchSnippet(
  operation,
  paramValues = {},
  paramIncluded = new Set(),
  bodyJson = {}
) {
  const activeParams = activeParamValues(operation, paramValues, paramIncluded);

  let urlPath = operation.path.replace(/\{([^}]+)\}/g, (_, name) =>
    activeParams[name] ? encodeURIComponent(activeParams[name]) : `{${name}}`
  );

  const queryParts = (operation.parameters ?? [])
    .filter((p) => p.in === 'query')
    .filter((p) => p.required || (paramIncluded.has(p.name) && activeParams[p.name] !== undefined))
    .map((p) => {
      const val =
        activeParams[p.name] ??
        (p.default !== null && p.default !== undefined
          ? String(p.default)
          : `$${p.name.toUpperCase()}`);
      const encoded =
        typeof val === 'string' && val.startsWith('$') ? val : encodeURIComponent(val);
      return `${p.name}=${encoded}`;
    });

  if (queryParts.length > 0) urlPath += `?${queryParts.join('&')}`;

  const method = String(operation.method ?? 'GET').toUpperCase();
  const hasBody = Object.keys(bodyJson ?? {}).length > 0;
  const headers = {
    Authorization: 'Bearer ${process.env.NEON_API_KEY}',
  };
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }

  const lines = [
    `const response = await fetch('${NEON_API_BASE_URL}${urlPath}', {`,
    `  method: '${method}',`,
    `  headers: {`,
    `    Authorization: \`Bearer \${process.env.NEON_API_KEY}\`,`,
  ];
  if (hasBody) {
    lines.push(`    'Content-Type': 'application/json',`);
  }
  lines.push(`  },`);
  if (hasBody) {
    const bodyPretty = JSON.stringify(bodyJson, null, 2)
      .split('\n')
      .map((line, idx) => (idx === 0 ? line : `  ${line}`))
      .join('\n');
    lines.push(`  body: JSON.stringify(${bodyPretty}),`);
  }
  lines.push(`});`);
  lines.push(``);
  lines.push(`const data = await response.json();`);
  return lines.join('\n');
}

function flattenObjectPaths(obj, prefix = '', out = {}) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return out;
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenObjectPaths(v, path, out);
    } else {
      out[path] = v;
    }
  }
  return out;
}

/**
 * Generates live-updated CLI snippet(s) synced with playground parameters and bodyJson.
 */
export function buildLiveCliSnippet(
  operation,
  paramValues = {},
  paramIncluded = new Set(),
  bodyJson = {}
) {
  const cli = operation?.cli;
  const commands = cli?.commands?.length
    ? cli.commands
    : cli?.command
      ? [{ command: cli.command, flags: cli.flags ?? [], positionals: cli.positionals ?? [] }]
      : [];
  if (commands.length === 0) return null;

  const activeParams = activeParamValues(operation, paramValues, paramIncluded);
  const flatBody = flattenObjectPaths(bodyJson);

  const snippets = commands.map(({ command, flags = [], positionals = [] }) => {
    const edits = {};
    const included = new Set();

    for (const flag of flags) {
      if (flag.apiEquivIn === 'body' && flatBody[flag.apiEquiv] !== undefined) {
        edits[flag.name] = String(flatBody[flag.apiEquiv]);
        included.add(flag.name);
      } else if (flag.apiEquiv && activeParams[flag.apiEquiv] !== undefined) {
        edits[flag.name] = String(activeParams[flag.apiEquiv]);
        included.add(flag.name);
      }
    }

    return buildCliCommand(command, positionals, flags, edits, included, activeParams);
  });

  if (snippets.length === 1) return snippets[0];
  return snippets
    .map((snippet, index) => {
      const label = commands[index].command?.split(/\s+/).pop()?.replaceAll('-', ' ');
      return `# ${label || `Command ${index + 1}`}\n${snippet}`;
    })
    .join('\n\n');
}

/**
 * Generates live-updated MCP JSON tool call synced with playground parameters and bodyJson.
 */
export function buildLiveMcpSnippet(
  operation,
  paramValues = {},
  paramIncluded = new Set(),
  bodyJson = {}
) {
  const mcp = operation?.mcp;
  if (!mcp?.tool) return null;

  const activeParams = activeParamValues(operation, paramValues, paramIncluded);
  const flatBody = flattenObjectPaths(bodyJson);
  const leafLookup = {};
  for (const [path, val] of Object.entries(flatBody)) {
    leafLookup[path.slice(path.lastIndexOf('.') + 1)] = val;
  }

  const input = {};
  for (const arg of mcp.arguments ?? []) {
    if (activeParams[arg.name] !== undefined) {
      input[arg.name] = activeParams[arg.name];
    } else if (flatBody[arg.name] !== undefined) {
      input[arg.name] = flatBody[arg.name];
    } else if (leafLookup[arg.name] !== undefined) {
      input[arg.name] = leafLookup[arg.name];
    } else if (arg.default !== undefined) {
      input[arg.name] = arg.default;
    } else if (arg.required) {
      input[arg.name] = `$${arg.name.toUpperCase()}`;
    }
  }

  return JSON.stringify({ tool: mcp.tool, input }, null, 2);
}

/**
 * Generates all live code snippets for Quick Start when in Playground mode.
 */
export function buildAllLiveSnippets(
  operation,
  paramValues = {},
  paramIncluded = new Set(),
  bodyJson = {}
) {
  const activeParams = activeParamValues(operation, paramValues, paramIncluded);
  const activeIncluded = new Set(
    [...paramIncluded].filter((name) => activeParams[name] !== undefined)
  );

  return {
    curl: buildCurl(operation, activeParams, activeIncluded, bodyJson),
    fetch: buildFetchSnippet(operation, activeParams, activeIncluded, bodyJson),
    typescript: buildTs(operation, activeParams, activeIncluded, bodyJson),
    cli: buildLiveCliSnippet(operation, activeParams, activeIncluded, bodyJson),
    mcp: buildLiveMcpSnippet(operation, activeParams, activeIncluded, bodyJson),
  };
}

/**
 * Builds the concrete HTTP request payload for the browser "Send Request" runner.
 */
export function buildResolvedRequest(
  operation,
  paramValues = {},
  paramIncluded = new Set(),
  bodyJson = {},
  apiKey = ''
) {
  const activeParams = activeParamValues(operation, paramValues, paramIncluded);
  const missingPathParams = [];

  const resolvedPath = operation.path.replace(/\{([^}]+)\}/g, (_, name) => {
    const val = activeParams[name];
    if (!val) {
      missingPathParams.push(name);
      return `{${name}}`;
    }
    return encodeURIComponent(val);
  });

  const searchParams = new URLSearchParams();
  for (const param of operation.parameters ?? []) {
    if (param.in !== 'query') continue;
    const isIncluded = param.required || paramIncluded.has(param.name);
    const val = activeParams[param.name];
    if (isIncluded && val !== undefined) {
      searchParams.set(param.name, val);
    }
  }

  const queryStr = searchParams.toString();
  const url = `${NEON_API_BASE_URL}${resolvedPath}${queryStr ? `?${queryStr}` : ''}`;
  const method = String(operation.method ?? 'GET').toUpperCase();
  const hasBody = Object.keys(bodyJson ?? {}).length > 0 && method !== 'GET' && method !== 'HEAD';

  const headers = {
    Accept: 'application/json',
  };
  if (apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }

  return {
    url,
    method,
    headers,
    body: hasBody ? JSON.stringify(bodyJson) : undefined,
    missingPathParams,
  };
}
