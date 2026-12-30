/**
 * Pure logic for the AI Gateway model catalog published at /models.json.
 *
 * `src/app/models.json/data.json` is that catalog. Production builds refresh it
 * from the Neon AI Gateway (scripts/update-models-from-ai-gateway.mjs). The `neon`
 * provider on models.dev is a downstream mirror we keep in sync, which is why drift
 * is classified by direction rather than reported as a single equality failure.
 *
 * Kept free of I/O so both the sync check and the offline validator can use it,
 * and so the classification rules can be tested without a network.
 */

/** Fields the two catalogs are expected to agree on. Everything else is shape. */
export const COMPARE_KEYS = [
  'name',
  'family',
  'type',
  'attachment',
  'reasoning',
  'reasoning_options',
  'tool_call',
  'temperature',
  'structured_output',
  'open_weights',
  'knowledge',
  'release_date',
  'last_updated',
  'modalities',
  'limit',
  'dimensions',
  'cost',
  'status',
];

const BOOLEAN_KEYS = [
  'released',
  'attachment',
  'reasoning',
  'tool_call',
  'temperature',
  'open_weights',
  'structured_output',
];
const DATE_KEYS = ['release_date', 'last_updated', 'knowledge'];
/** Every field a published chat model must carry. */
const REQUIRED_KEYS = [
  'id',
  'name',
  'lab',
  'provider',
  'family',
  'released',
  'attachment',
  'reasoning',
  'tool_call',
  'temperature',
  'modalities',
  'limit',
  'open_weights',
  'release_date',
  'last_updated',
];
/**
 * `type: "embedding"` is a different shape, not a chat model with gaps: no reasoning, no tool
 * calls, no attachment/modalities/limit — those describe chat-completion behavior. `dimensions`
 * (the vector length) replaces them as the one fact that matters.
 */
const EMBEDDING_REQUIRED_KEYS = [
  'id',
  'name',
  'lab',
  'provider',
  'family',
  'released',
  'dimensions',
  'open_weights',
  'release_date',
  'last_updated',
];
/**
 * `type: "decision"` (a System One model: takes a state and questions, returns a choice, a
 * probability, or a score per question) is likewise its own shape: no chat fields, input-only
 * billing, and no `dimensions`. It has a context window but no output limit.
 */
const DECISION_REQUIRED_KEYS = EMBEDDING_REQUIRED_KEYS.filter((key) => key !== 'dimensions');
const MODEL_TYPES = new Set(['embedding', 'decision']);
/**
 * These strings are interpolated into the MDX of each model's detail page, where `{…}` is
 * evaluated as JavaScript at build time and `<…>` as JSX. The build-time refresh takes them from
 * the gateway listing, so they are refused here rather than trusted.
 */
const MDX_SYNTAX = /[{}<>]/;
/** `limit.output` is required upstream; `limit.context` is not, but every entry has it. */
const REQUIRED_LIMIT_KEYS = ['output'];
const MODALITIES = new Set(['text', 'image', 'audio', 'video', 'pdf']);
const LIMIT_KEYS = new Set(['context', 'input', 'output']);
const REASONING_OPTION_TYPES = new Set(['toggle', 'effort', 'budget_tokens']);
const STATUSES = new Set(['alpha', 'beta', 'deprecated']);
/** Nested rate blocks, keyed by the condition under which they apply. */
const NESTED_COST_KEYS = new Set(['context_over_200k']);
const ISO_DATE = /^\d{4}-\d{2}(-\d{2})?$/;
const FULL_DATE = /^\d{4}-\d{2}-\d{2}$/;
/**
 * Rate keys a `[cost]` block may carry, besides the `tiers` array. `output_image` (image output
 * tokens, billed apart from text output) is ours: models.dev's cost schema has no image rate.
 */
const COST_RATE_KEYS = new Set([
  'input',
  'output',
  'output_image',
  'cache_read',
  'cache_write',
  'input_audio',
  'output_audio',
  'reasoning',
]);

const isPlainObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

// A regex accepts 2026-02-31. Round-tripping through Date does not.
function isRealDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const parts = value.split('-').map(Number);
  const [y, m, d] = [parts[0], parts[1], parts[2] ?? 1];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

// `expiration_date` is the one date that must carry a day: null, or a real YYYY-MM-DD.
function validateExpirationDate(value) {
  return (
    value === null || (typeof value === 'string' && FULL_DATE.test(value) && isRealDate(value))
  );
}

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key]);
    return out;
  }
  return value;
}

function comparable(model) {
  const picked = {};
  for (const key of COMPARE_KEYS) if (model[key] !== undefined) picked[key] = model[key];
  // The mirror cannot carry `output_image` (see COST_RATE_KEYS), so it is not drift.
  if (picked.cost) {
    const { output_image: _outputImage, ...mirroredCost } = picked.cost;
    picked.cost = mirroredCost;
  }
  return canonical(picked);
}

/**
 * Classify how the mirror differs from the catalog we publish.
 *
 * Direction is the whole point. We ship a model here first and open the upstream
 * PR afterwards, so a model we have and models.dev does not is the normal state
 * of an in-flight change, not a fault. The reverse is not: if models.dev lists a
 * `neon` model our own catalog does not, it is advertising something we may not
 * serve, and whoever reads it acts on that.
 *
 * A field that differs cannot be attributed to either side from a comparison
 * alone — we may have corrected a price, or upstream may have edited our entry —
 * so it is reported for review rather than blamed.
 *
 * A model with `released: false` is cataloged ahead of its announcement, so the mirror is
 * not expected to match it yet. It is left out of every comparison, on both sides.
 */
export function classifyDrift(website, modelsDev) {
  const unreleased = Object.keys(website)
    .filter((id) => website[id].released === false)
    .sort();
  const skipped = new Set(unreleased);
  const ours = new Set(Object.keys(website).filter((id) => !skipped.has(id)));
  const theirs = new Set(Object.keys(modelsDev).filter((id) => !skipped.has(id)));

  const awaitingUpstream = [...ours].filter((id) => !theirs.has(id)).sort();
  const missingFromWebsite = [...theirs].filter((id) => !ours.has(id)).sort();

  const fieldDrift = [];
  for (const id of [...ours].filter((x) => theirs.has(x)).sort()) {
    const w = comparable(website[id]);
    const m = comparable(modelsDev[id]);
    if (JSON.stringify(w) === JSON.stringify(m)) continue;
    const fields = [];
    for (const key of [...new Set([...Object.keys(w), ...Object.keys(m)])].sort()) {
      if (JSON.stringify(w[key]) !== JSON.stringify(m[key])) {
        fields.push({ field: key, website: w[key], modelsDev: m[key] });
      }
    }
    fieldDrift.push({ id, fields });
  }

  return {
    awaitingUpstream,
    missingFromWebsite,
    fieldDrift,
    unreleased,
    inSync:
      awaitingUpstream.length === 0 && missingFromWebsite.length === 0 && fieldDrift.length === 0,
    /** Expected while an upstream PR is open. Reported, never failed on. */
    hasSyncDebt: awaitingUpstream.length > 0 || fieldDrift.length > 0,
    /** models.dev advertises a Neon model we do not publish. Always a fault. */
    hasFault: missingFromWebsite.length > 0,
  };
}

/**
 * Validate the authored catalog.
 *
 * Nothing generates this file any more, so nothing else guarantees its shape.
 * The checks are the invariants every consumer already assumes — `/models.json`,
 * `/models`, the docs model index, and the generated per-model markdown — stated
 * once here instead of each reader defaulting around a missing value.
 *
 * `released` is required on every model, with no default: `false` marks a model cataloged
 * ahead of its announcement, which consumers that list models to users (the console model
 * picker) hide. An absent flag would force each consumer to guess.
 *
 * Deliberately not required: `cost`, `knowledge`, `structured_output`. Real
 * entries legitimately omit them, and demanding them would force a placeholder,
 * which is worse than an absent field.
 *
 * `type: "embedding"` swaps the required set entirely (see `EMBEDDING_REQUIRED_KEYS`) — a model
 * on `/v1/embeddings` has no reasoning, tool calls, attachments, or generation limit to report,
 * and `dimensions` (the vector length) is the fact that actually describes it.
 *
 * `type: "decision"` (see `DECISION_REQUIRED_KEYS`) is the same idea without `dimensions`: a
 * decision model generates no text, so it has no chat fields or output limit and is billed on
 * input only.
 */
export function validateCatalog(data) {
  const errors = [];
  const fail = (msg) => errors.push(msg);

  const neon = data?.neon;
  if (!neon || typeof neon !== 'object') {
    fail('missing the top-level `neon` provider object');
    return errors;
  }
  for (const key of ['id', 'name', 'api', 'env', 'doc']) {
    if (neon[key] === undefined) fail(`neon.${key} is missing`);
  }
  const models = neon.models;
  if (!models || typeof models !== 'object' || Array.isArray(models)) {
    fail('neon.models is not an object');
    return errors;
  }
  if (Object.keys(models).length === 0) {
    fail('neon.models is empty');
    return errors;
  }

  for (const [key, model] of Object.entries(models)) {
    const at = (field) => `${key}.${field}`;
    if (key.trim() === '') fail('a model is keyed by an empty string');
    if (!isPlainObject(model)) {
      fail(`${key} is not an object`);
      continue;
    }
    if (model.id !== key) fail(`${at('id')} is ${JSON.stringify(model.id)}, expected ${key}`);

    if (model.type !== undefined && !MODEL_TYPES.has(model.type)) {
      fail(`${at('type')} must be one of ${[...MODEL_TYPES].join(', ')}`);
    }
    const isEmbedding = model.type === 'embedding';
    const isDecision = model.type === 'decision';
    const requiredKeys = isEmbedding
      ? EMBEDDING_REQUIRED_KEYS
      : isDecision
        ? DECISION_REQUIRED_KEYS
        : REQUIRED_KEYS;
    for (const field of requiredKeys) {
      if (model[field] === undefined) fail(`${at(field)} is missing`);
    }
    if (
      model.dimensions !== undefined &&
      (!Number.isInteger(model.dimensions) || model.dimensions <= 0)
    ) {
      fail(
        `${at('dimensions')} must be a positive integer, got ${JSON.stringify(model.dimensions)}`
      );
    }
    for (const field of ['id', 'name', 'lab', 'provider', 'family']) {
      if (
        model[field] !== undefined &&
        (typeof model[field] !== 'string' || model[field].trim() === '')
      ) {
        fail(`${at(field)} must be a non-empty string`);
      } else if (typeof model[field] === 'string' && MDX_SYNTAX.test(model[field])) {
        fail(`${at(field)} must not contain {, }, < or >`);
      }
    }
    if (model.status !== undefined && !STATUSES.has(model.status)) {
      fail(`${at('status')} must be one of ${[...STATUSES].join(', ')}`);
    }
    for (const field of BOOLEAN_KEYS) {
      if (model[field] !== undefined && typeof model[field] !== 'boolean') {
        fail(`${at(field)} must be a boolean`);
      }
    }
    for (const field of DATE_KEYS) {
      if (model[field] !== undefined && !isRealDate(model[field])) {
        fail(`${at(field)} must be a real YYYY-MM-DD date, got ${JSON.stringify(model[field])}`);
      }
    }
    if (model.expiration_date !== undefined && !validateExpirationDate(model.expiration_date)) {
      fail(
        `${at('expiration_date')} must be null or a YYYY-MM-DD date, got ${JSON.stringify(model.expiration_date)}`
      );
    }

    if (model.modalities !== undefined) {
      if (!isPlainObject(model.modalities)) {
        fail(`${at('modalities')} must be an object`);
      } else {
        for (const side of ['input', 'output']) {
          const list = model.modalities[side];
          if (!Array.isArray(list) || list.length === 0) {
            fail(`${at(`modalities.${side}`)} must be a non-empty array`);
            continue;
          }
          const unknown = list.filter((x) => !MODALITIES.has(x));
          if (unknown.length > 0) {
            fail(`${at(`modalities.${side}`)} has unknown modalities: ${unknown.join(', ')}`);
          }
        }
      }
    }

    if (model.limit !== undefined) {
      if (!isPlainObject(model.limit)) {
        fail(`${at('limit')} must be an object`);
      } else {
        for (const field of model.type === 'decision' ? [] : REQUIRED_LIMIT_KEYS) {
          if (model.limit[field] === undefined) fail(`${at(`limit.${field}`)} is missing`);
        }
        for (const [field, value] of Object.entries(model.limit)) {
          if (!LIMIT_KEYS.has(field)) {
            fail(`${at(`limit.${field}`)} is not a known limit`);
          } else if (!Number.isInteger(value) || value <= 0) {
            fail(
              `${at(`limit.${field}`)} must be a positive integer, got ${JSON.stringify(value)}`
            );
          }
        }
      }
    }

    if (model.cost !== undefined) {
      // Embedding and decision billing is input-only — there is no completion to charge for, so
      // unlike a chat model, their `cost` block is not missing an `output` rate; it never had one.
      errors.push(
        ...costErrors(model.cost, at('cost'), { requireRates: !isEmbedding && !isDecision })
      );
    }

    if (model.reasoning_options !== undefined) {
      if (!Array.isArray(model.reasoning_options)) {
        fail(`${at('reasoning_options')} must be an array`);
      } else {
        model.reasoning_options.forEach((opt, i) => {
          if (!opt || !REASONING_OPTION_TYPES.has(opt.type)) {
            fail(
              `${at(`reasoning_options[${i}]`)}.type must be one of ${[...REASONING_OPTION_TYPES].join(', ')}`
            );
          } else if (opt.type === 'effort' && !Array.isArray(opt.values)) {
            fail(`${at(`reasoning_options[${i}]`)} is an effort option without \`values\``);
          }
        });
      }
      if (model.reasoning !== true) {
        fail(`${at('reasoning_options')} is set but ${at('reasoning')} is not true`);
      }
    }
  }

  return errors;
}

/**
 * A `[cost]` block, or one of the nested rate objects inside it.
 *
 * An empty block is rejected rather than tolerated: a model whose price is not
 * known omits `cost` entirely, and `{}` would render as a price of nothing.
 */
function costErrors(cost, at, { requireRates = true } = {}) {
  const errors = [];
  if (!isPlainObject(cost)) return [`${at} must be an object`];

  const rateKeys = Object.keys(cost).filter((k) => k !== 'tiers');
  if (requireRates) {
    if (typeof cost.input !== 'number' || typeof cost.output !== 'number') {
      errors.push(`${at} needs both an input and an output rate; omit cost entirely if unknown`);
    }
    // `requireRates: false` is embedding billing, not "rates are optional" — there is still no
    // such thing as a model whose input rate is unknown but priced anyway.
  } else if (typeof cost.input !== 'number') {
    errors.push(`${at} needs an input rate; omit cost entirely if unknown`);
  }

  for (const field of rateKeys) {
    const value = cost[field];
    // `context_over_200k` and friends are nested rate blocks. They are held to
    // the same rules as the top level, including needing both rates — an empty
    // one says the condition is free.
    if (NESTED_COST_KEYS.has(field)) {
      errors.push(...costErrors(value, `${at}.${field}`));
      continue;
    }
    if (!COST_RATE_KEYS.has(field)) {
      errors.push(`${at}.${field} is not a known rate; add it to COST_RATE_KEYS if it is real`);
      continue;
    }
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
      errors.push(`${at}.${field} must be a non-negative number, got ${JSON.stringify(value)}`);
    }
  }

  if (cost.tiers !== undefined) {
    if (!Array.isArray(cost.tiers)) {
      errors.push(`${at}.tiers must be an array`);
    } else {
      const seen = new Set();
      cost.tiers.forEach((tier, i) => {
        const where = `${at}.tiers[${i}]`;
        if (!isPlainObject(tier)) {
          errors.push(`${where} must be an object`);
          return;
        }
        // The descriptor sits alongside the rates but is metadata, so it is
        // checked as metadata rather than rate-checked — `size` is a token
        // count, not a price.
        const { tier: descriptor, ...rates } = tier;
        if (!isPlainObject(descriptor)) {
          errors.push(`${where}.tier must be an object describing when the rate applies`);
        } else {
          if (descriptor.type !== 'context') {
            errors.push(`${where}.tier.type must be "context"`);
          }
          if (!Number.isInteger(descriptor.size) || descriptor.size <= 0) {
            errors.push(`${where}.tier.size must be a positive integer`);
          }
          const fingerprint = `${descriptor.type}:${descriptor.size}`;
          if (seen.has(fingerprint)) errors.push(`${at}.tiers has two entries for ${fingerprint}`);
          seen.add(fingerprint);
        }
        errors.push(...costErrors(rates, where));
      });
    }
  }

  return errors;
}
