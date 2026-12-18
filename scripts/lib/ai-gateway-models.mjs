// Maps the Neon AI Gateway models listing (GET /v1/models) to the entry shape of
// src/app/models.json/data.json. Fields the listing can't supply (`released`,
// `last_updated`, `cost.input_audio`) are carried over from the committed entry.

import { validateCatalog } from './models-catalog.mjs';

export const DEFAULT_TIMEOUT_MS = 15000;

const MODALITY = { file: 'pdf' };

export async function fetchAiGatewayModels({
  baseUrl,
  token,
  fetchImpl = fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  const res = await fetchImpl(`${baseUrl.replace(/\/+$/, '')}/v1/models`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`AI Gateway models fetch failed: ${res.status} ${res.statusText}`);
  const body = await res.json();
  if (!Array.isArray(body?.data)) throw new Error('AI Gateway models response has no data[]');
  return body.data;
}

// USD-per-token decimal string -> USD per 1M tokens, shifted as a string so
// "0.0000002" becomes 0.2 rather than 0.19999999999999998.
function perMillion(value) {
  const str = String(value);
  if (!/^\d+(\.\d+)?$/.test(str)) throw new Error(`Unexpected price: ${str}`);
  const [int, frac = ''] = str.split('.');
  const digits = frac.padEnd(6, '0');
  const whole = `${int}${digits.slice(0, 6)}`.replace(/^0+(?=\d)/, '');
  const rest = digits.slice(6).replace(/0+$/, '');
  return Number(rest ? `${whole}.${rest}` : whole);
}

function rates(pricing) {
  const out = {};
  if (pricing.prompt != null) out.input = perMillion(pricing.prompt);
  if (pricing.completion != null) out.output = perMillion(pricing.completion);
  if (pricing.input_cache_read != null) out.cache_read = perMillion(pricing.input_cache_read);
  if (pricing.input_cache_write != null) out.cache_write = perMillion(pricing.input_cache_write);
  return out;
}

// A System One decision model answers questions about a state and generates no text, so it is
// billed on input only. The gateway lists it with `completion: "0"`.
const isDecision = (item) => item.dialects?.includes('systemone') === true;

function toCost(item, committedCost = {}) {
  const cost = rates(item.pricing);
  if (item.pricing.image_output != null) cost.output_image = perMillion(item.pricing.image_output);
  if (item.model_type === 'embedding' || isDecision(item)) delete cost.output;
  if (committedCost.input_audio != null) cost.input_audio = committedCost.input_audio;
  const overrides = item.pricing.overrides ?? [];
  if (overrides.length) {
    cost.tiers = overrides.map((o) => ({
      ...rates(o),
      tier: { type: 'context', size: o.min_prompt_tokens },
    }));
    cost.context_over_200k = rates(overrides[0]);
  }
  return cost;
}

// models.dev terms: the lab made the model, the provider serves it. Databricks
// provides every model on the gateway except TypeSafe AI's own closed-weight Jev,
// which TypeSafe AI hosts.
export const providerFor = ({ lab, openWeights }) =>
  lab === 'typesafe' && !openWeights ? 'typesafe' : 'databricks';

export function toCatalogEntry(item, committedEntry = {}) {
  const entry = {
    id: item.id,
    name: item.name,
    lab: item.owned_by,
    provider: providerFor({ lab: item.owned_by, openWeights: item.features.open_weights }),
    family: item.family,
    // Committed `released: false` holds a model back until it is announced.
    released: committedEntry.released ?? true,
  };
  const lastUpdated = committedEntry.last_updated ?? item.release_date;
  const f = item.features;

  if (item.model_type === 'embedding') {
    return {
      ...entry,
      type: 'embedding',
      dimensions: item.dimensions,
      open_weights: f.open_weights,
      release_date: item.release_date,
      last_updated: lastUpdated,
      cost: toCost(item, committedEntry.cost),
    };
  }

  if (isDecision(item)) {
    return {
      ...entry,
      type: 'decision',
      open_weights: f.open_weights,
      release_date: item.release_date,
      last_updated: lastUpdated,
      ...(item.context_length && { limit: { context: item.context_length } }),
      cost: toCost(item, committedEntry.cost),
    };
  }

  entry.attachment = f.attachment;
  entry.reasoning = f.reasoning;
  if (item.reasoning_options?.length) entry.reasoning_options = item.reasoning_options;
  entry.tool_call = f.tool_call;
  entry.temperature = f.temperature;
  entry.structured_output = f.structured_output;
  entry.open_weights = f.open_weights;
  if (item.knowledge_cutoff) entry.knowledge = item.knowledge_cutoff;
  entry.release_date = item.release_date;
  entry.last_updated = lastUpdated;
  entry.modalities = {
    input: item.architecture.input_modalities.map((m) => MODALITY[m] ?? m),
    output: item.architecture.output_modalities,
  };
  entry.limit = { context: item.context_length };
  if (item.max_input_tokens && item.max_input_tokens !== item.context_length) {
    entry.limit.input = item.max_input_tokens;
  }
  entry.limit.output = item.max_tokens;
  entry.cost = toCost(item, committedEntry.cost);
  return entry;
}

// Committed ids keep their position; ids new to the listing are appended in
// listing order; ids the listing no longer has are dropped, except those in
// `keepIds`, which keep their committed entry unchanged.
export function buildCatalog(items, committedCatalog, keepIds = []) {
  const committedModels = committedCatalog.neon.models;
  const byId = new Map(items.map((item) => [item.id, item]));
  const keep = new Set(keepIds);
  const ids = [
    ...Object.keys(committedModels).filter((id) => byId.has(id) || keep.has(id)),
    ...items.map((item) => item.id).filter((id) => !(id in committedModels)),
  ];
  const models = {};
  for (const id of ids) {
    models[id] = byId.has(id)
      ? toCatalogEntry(byId.get(id), committedModels[id])
      : committedModels[id];
  }
  return { ...committedCatalog, neon: { ...committedCatalog.neon, models } };
}

const isUnpriced = (entry) => !entry.cost || (!entry.cost.input && !entry.cost.output);

// One bad listing entry must not freeze the whole catalog. Checks each model on
// its own: an invalid entry falls back to its committed version if that one is
// valid, and is dropped otherwise. A model new to the catalog with $0 input and
// output pricing is held back too, so it isn't published as free.
// Returns the repaired catalog and what was skipped, for the build log.
export function skipInvalidModels(catalog, committedCatalog) {
  const committedModels = committedCatalog.neon.models;
  const models = { ...catalog.neon.models };
  const errorsFor = (id, entry) =>
    validateCatalog({ ...catalog, neon: { ...catalog.neon, models: { [id]: entry } } });
  const skipped = [];
  for (const [id, entry] of Object.entries(models)) {
    let reason = errorsFor(id, entry)[0];
    if (!reason && !(id in committedModels) && isUnpriced(entry)) {
      reason = `${id} lists $0 input and output pricing`;
    }
    if (!reason) continue;
    const committed = committedModels[id];
    if (committed && errorsFor(id, committed).length === 0) {
      models[id] = committed;
      skipped.push({ id, reason, kept: true });
    } else {
      delete models[id];
      skipped.push({ id, reason, kept: false });
    }
  }
  return { catalog: { ...catalog, neon: { ...catalog.neon, models } }, skipped };
}
