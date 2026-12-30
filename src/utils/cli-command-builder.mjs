// Pure, framework-free helpers for building interactive Neon CLI commands
// directly from scripts/docs-checks/neonctl/schema.json.

const GLOBAL_OPTION_ORDER = [
  'output',
  'api-key',
  'context-file',
  'profile',
  'config-dir',
  'analytics',
  'color',
];

function resolveCommandParts(schema, command) {
  const parts = String(command ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  let pool = schema?.commands ?? {};
  const chain = [];

  for (const part of parts) {
    const next = pool?.[part];
    if (!next) return null;
    chain.push({ name: part, node: next });
    pool = next.commands ?? {};
  }

  return { parts, chain, leaf: chain[chain.length - 1]?.node ?? null };
}

/**
 * Extracts a lightweight, serializable command specification from schema.json
 * so Server Components can pass only the active command's spec to the client.
 */
export function extractCommandSpec(schema, command) {
  const resolved = resolveCommandParts(schema, command);
  if (!resolved || !resolved.leaf) return null;

  const { parts, chain, leaf } = resolved;
  const optionMap = new Map();

  for (const { name: scopeName, node } of chain) {
    for (const [optName, opt] of Object.entries(node.options ?? {})) {
      optionMap.set(optName, {
        name: optName,
        alias: opt.alias ?? null,
        type: opt.type ?? 'string',
        describe: opt.describe ?? '',
        required: Boolean(opt.required || opt.demandOption),
        default: opt.default,
        defaultText: opt.defaultText ?? null,
        choices: Array.isArray(opt.choices) ? opt.choices.map(String) : null,
        inheritedFrom: scopeName !== parts[parts.length - 1] ? scopeName : null,
      });
    }
  }

  const globalOptions = [];
  const rawGlobals = schema?.globalOptions ?? {};
  const seenGlobals = new Set();

  for (const key of GLOBAL_OPTION_ORDER) {
    if (rawGlobals[key]) {
      seenGlobals.add(key);
      const opt = rawGlobals[key];
      globalOptions.push({
        name: key,
        alias: opt.alias ?? null,
        type: opt.type ?? 'string',
        describe: opt.describe ?? '',
        required: false,
        default: opt.default,
        defaultText: opt.defaultText ?? null,
        choices: Array.isArray(opt.choices) ? opt.choices.map(String) : null,
      });
    }
  }

  for (const [key, opt] of Object.entries(rawGlobals)) {
    if (seenGlobals.has(key) || key === 'help' || key === 'version') continue;
    globalOptions.push({
      name: key,
      alias: opt.alias ?? null,
      type: opt.type ?? 'string',
      describe: opt.describe ?? '',
      required: false,
      default: opt.default,
      defaultText: opt.defaultText ?? null,
      choices: Array.isArray(opt.choices) ? opt.choices.map(String) : null,
    });
  }

  const positionals = (leaf.positionals ?? []).map((pos) => ({
    name: pos.name,
    describe: pos.describe ?? '',
    type: pos.type ?? 'string',
    required: Boolean(pos.required || pos.demandOption),
    default: pos.default,
    choices: Array.isArray(pos.choices) ? pos.choices.map(String) : null,
  }));

  const options = [...optionMap.values()].sort((a, b) => {
    if (a.required !== b.required) return a.required ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return {
    command: parts.join(' '),
    describe: leaf.describe ?? '',
    positionals,
    options,
    globalOptions,
  };
}

export function buildInitialCliState(spec) {
  const positionalValues = {};
  for (const pos of spec?.positionals ?? []) {
    positionalValues[pos.name] =
      pos.default !== undefined && pos.default !== null ? String(pos.default) : '';
  }

  const optionValues = {};
  const includedOptions = new Set();

  for (const opt of [...(spec?.options ?? []), ...(spec?.globalOptions ?? [])]) {
    if (opt.required) {
      includedOptions.add(opt.name);
    }
    if (opt.type === 'boolean') {
      optionValues[opt.name] = opt.default === false ? 'false' : 'true';
    } else if (opt.default !== undefined && opt.default !== null && opt.default !== '') {
      optionValues[opt.name] = String(opt.default);
    } else {
      optionValues[opt.name] = '';
    }
  }

  return {
    binary: 'neon',
    multiline: false,
    positionalValues,
    optionValues,
    includedOptions,
  };
}

export function shellQuote(value) {
  const str = String(value ?? '');
  if (str === '') return "''";
  if (/^[A-Za-z0-9_./:@%+=,-]+$/.test(str)) return str;
  return `'${str.replace(/'/g, "'\\''")}'`;
}

export function validateCliState(spec, state) {
  const errors = {};
  const positionalValues = state?.positionalValues ?? {};
  const optionValues = state?.optionValues ?? {};
  const includedOptions = state?.includedOptions ?? new Set();

  for (const pos of spec?.positionals ?? []) {
    const val = String(positionalValues[pos.name] ?? '').trim();
    if (pos.required && !val) {
      errors[`pos:${pos.name}`] = 'This positional argument is required.';
      continue;
    }
    if (val && pos.choices?.length && !pos.choices.includes(val)) {
      errors[`pos:${pos.name}`] = `Must be one of: ${pos.choices.join(', ')}.`;
    }
  }

  for (const opt of [...(spec?.options ?? []), ...(spec?.globalOptions ?? [])]) {
    const included = opt.required || includedOptions.has(opt.name);
    if (!included) continue;

    if (opt.type === 'boolean') continue;

    const raw = String(optionValues[opt.name] ?? '').trim();
    if (!raw) {
      if (opt.required) {
        errors[`opt:${opt.name}`] = 'This option is required.';
      }
      continue;
    }

    if (opt.type === 'number' && !Number.isFinite(Number(raw))) {
      errors[`opt:${opt.name}`] = 'Must be a valid number.';
      continue;
    }

    if (opt.choices?.length && !opt.choices.includes(raw)) {
      errors[`opt:${opt.name}`] = `Must be one of: ${opt.choices.join(', ')}.`;
    }
  }

  return errors;
}

export function buildCliCommandString(spec, state) {
  if (!spec?.command) return '';

  const binary = state?.binary === 'npx neonctl' ? 'npx neonctl' : 'neon';
  const base = `${binary} ${spec.command}`;
  const positionalValues = state?.positionalValues ?? {};
  const optionValues = state?.optionValues ?? {};
  const includedOptions = state?.includedOptions ?? new Set();

  const positionalTokens = [];
  for (const pos of spec.positionals ?? []) {
    const raw = String(positionalValues[pos.name] ?? '').trim();
    if (raw) {
      positionalTokens.push(shellQuote(raw));
    } else if (pos.required) {
      positionalTokens.push(`<${pos.name}>`);
    }
  }

  const flagTokens = [];
  for (const opt of [...(spec.options ?? []), ...(spec.globalOptions ?? [])]) {
    const included = opt.required || includedOptions.has(opt.name);
    if (!included) continue;

    if (opt.type === 'boolean') {
      const val = String(optionValues[opt.name] ?? 'true');
      if (opt.default === true && val === 'false') {
        flagTokens.push(`--no-${opt.name}`);
      } else if (val === 'false') {
        flagTokens.push(`--${opt.name} false`);
      } else {
        flagTokens.push(`--${opt.name}`);
      }
      continue;
    }

    const raw = String(optionValues[opt.name] ?? '').trim();
    if (raw) {
      flagTokens.push(`--${opt.name} ${shellQuote(raw)}`);
    } else if (opt.required) {
      flagTokens.push(`--${opt.name} <${opt.name}>`);
    }
  }

  const head = [base, ...positionalTokens].join(' ');
  if (flagTokens.length === 0) return head;

  if (state?.multiline || flagTokens.length >= 3) {
    return `${head} \\\n  ${flagTokens.join(' \\\n  ')}`;
  }

  return `${head} ${flagTokens.join(' ')}`;
}
