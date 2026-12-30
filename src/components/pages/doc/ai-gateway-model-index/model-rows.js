/**
 * Pure derivation + formatting helpers for the AI Gateway model catalog.
 *
 * Shared (CommonJS) so BOTH the interactive component (model-index-client.jsx)
 * and the llms markdown mirror (src/scripts/process-md-for-llms.js) build rows
 * the same way — the web table and the agent-facing markdown can never disagree.
 *
 * Input is the `neon` provider object from /models.json (models.dev-shaped).
 * Each model carries `lab` (who made it) and `provider` (who serves it).
 */

const LAB_ORDER = [
  'anthropic',
  'openai',
  'google',
  'meta',
  'alibaba',
  'zhipuai',
  'thinkingmachines',
  'moonshotai',
  'xai',
  'typesafe',
];

// Lab and provider ids share one namespace: most labs also serve their own models.
const ORG_LABELS = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google',
  meta: 'Meta',
  alibaba: 'Alibaba',
  zhipuai: 'Zhipu AI',
  zhipu: 'Zhipu AI',
  thinkingmachines: 'Thinking Machines',
  moonshotai: 'Moonshot AI',
  moonshot: 'Moonshot AI',
  xai: 'xAI',
  typesafe: 'TypeSafe AI',
  deepseek: 'DeepSeek',
  baai: 'BAAI',
  databricks: 'Databricks',
};

const MODEL_CATALOG_NOTE =
  "Prices are per million tokens at each provider's list rate, with no Neon markup. Inference draws down your prepaid AI Gateway credits. A model shown as Free costs nothing right now, but your organization still needs AI Gateway credits to call it. Click a model for a copy-paste quickstart.";

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const orgLabel = (id) => ORG_LABELS[id] || (id ? id[0].toUpperCase() + id.slice(1) : '—');

// e.g. 65536 -> "65,536", 1050000 -> "1,050,000".
const formatContextWindow = (tokens) => {
  if (!tokens) return '—';
  return tokens.toLocaleString('en-US');
};

// Price per million tokens: 0.4 -> "$0.40", 15 -> "$15", 0.042 -> "$0.042", 0 -> "Free".
const formatPrice = (pricePerMillion) => {
  if (pricePerMillion === undefined || pricePerMillion === null) return '—';
  if (pricePerMillion === 0) return 'Free';
  const fixed = pricePerMillion.toFixed(2);
  if (Number(fixed) !== pricePerMillion) return `$${pricePerMillion}`;
  const trimmed = fixed.endsWith('.00') ? fixed.slice(0, -3) : fixed;
  return `$${trimmed}`;
};

// "2026-02-17" -> "Feb 2026". Stable across server/client (no Intl locale drift).
const formatDate = (iso) => {
  if (!iso) return '—';
  const [year, month] = iso.split('-');
  const monthIndex = Number(month) - 1;
  if (!year || Number.isNaN(monthIndex) || !MONTHS[monthIndex]) return iso;
  return `${MONTHS[monthIndex]} ${year}`;
};

// "2027-01-05" -> "Jan 5, 2027". Keeps the day (formatDate drops it) and, like formatDate, avoids
// Intl so the server and the client always agree. Anything but a full YYYY-MM-DD date is null.
const formatFullDate = (iso) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!match) return null;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return null;
  return `${month} ${Number(match[3])}, ${match[1]}`;
};

// `imageGeneration` is the Responses image_generation tool (OpenAI models); `imageOutput` is a
// model that returns the image itself (the Gemini image models).
const isImageCapable = (capability) =>
  capability?.entitled !== false &&
  (capability?.imageGeneration === true || capability?.imageOutput === true);
// From the catalog (`model.type`), not measured capabilities: the catalog is allowed to list a
// model before it has been probed, same as any other model, and an embedding model is still an
// embedding model while unmeasured — it just has no known-working endpoint yet (see
// `deriveEndpoints`, which stays capability-gated).
const isEmbedding = (model) => model?.type === 'embedding';
const isDecision = (model) => model?.type === 'decision';

// The gateway routes a model reaches. Conveyed to users mainly through the
// quickstart snippet's base URL; surfaced here for the markdown mirror.
const deriveEndpoints = (capability) => {
  if (!capability || capability.entitled === false || capability.chat === 'not-entitled') {
    return [];
  }

  // An embedding model's chat-shaped fields (`chat: 'not-served'`, no native dialect, no
  // Responses) all read false, so the checks below would silently return an empty list. Its
  // actual route is /v1/embeddings, not "no route at all".
  if (capability.embeddings) return ['embeddings'];

  const endpoints = [];
  if (capability.chat !== 'not-served') endpoints.push('chat/completions');
  if (capability.nativeDialect === 'gemini') endpoints.push('gemini');
  if (capability.nativeDialect === 'anthropic') endpoints.push('anthropic/messages');
  if (capability.responses) endpoints.push('openai/responses');
  return endpoints;
};

const toRow = (model, capability) => {
  const inputs = model.modalities?.input ?? [];
  const contextWindow = model.limit?.context;
  const costInput = model.cost?.input;
  const costOutput = model.cost?.output;
  const costOutputImage = model.cost?.output_image;
  return {
    id: model.id,
    name: model.name,
    lab: model.lab,
    labName: orgLabel(model.lab),
    provider: model.provider,
    providerName: orgLabel(model.provider),
    inputs,
    inputsLabel: inputs.length ? inputs.join(', ') : '—',
    contextWindow,
    contextLabel: formatContextWindow(contextWindow),
    reasoning: Boolean(model.reasoning),
    costInput,
    costOutput,
    costInputLabel: formatPrice(costInput),
    costOutputLabel: formatPrice(costOutput),
    costOutputImageLabel: costOutputImage === undefined ? null : formatPrice(costOutputImage),
    knowledge: model.knowledge || null,
    releaseDate: model.release_date || null,
    releaseLabel: formatDate(model.release_date),
    expirationDate: model.expiration_date || null,
    expirationLabel: formatFullDate(model.expiration_date),
    openWeights: Boolean(model.open_weights),
    license: model.open_weights ? 'Open weights' : 'Proprietary',
    endpoints: deriveEndpoints(capability),
    isImageCapable: isImageCapable(capability),
    isEmbedding: isEmbedding(model),
    isDecision: isDecision(model),
    dimensions: model.dimensions,
    hasMeasuredCapabilities: Boolean(capability),
  };
};

// All rows, sorted by lab order then release date (newest first).
const buildRows = (neonProvider, capabilities) => {
  const models = neonProvider?.models ?? {};
  const capabilitiesById = new Map(
    (capabilities?.models ?? []).map((capability) => [capability.id, capability])
  );
  return Object.values(models)
    .map((model) => toRow(model, capabilitiesById.get(model.id)))
    .sort((a, b) => {
      const pa = LAB_ORDER.indexOf(a.lab);
      const pb = LAB_ORDER.indexOf(b.lab);
      const oa = pa === -1 ? 99 : pa;
      const ob = pb === -1 ? 99 : pb;
      if (oa !== ob) return oa - ob;
      return (b.releaseDate ?? '').localeCompare(a.releaseDate ?? '');
    });
};

// Rows grouped into ordered lab sections (used by the markdown mirror).
const groupByLab = (rows) => {
  const byLab = new Map();
  for (const row of rows) {
    if (!byLab.has(row.lab)) byLab.set(row.lab, []);
    byLab.get(row.lab).push(row);
  }
  const present = [...byLab.keys()];
  const ordered = [
    ...LAB_ORDER.filter((lab) => byLab.has(lab)),
    ...present.filter((lab) => !LAB_ORDER.includes(lab)),
  ];
  return ordered.map((labId) => ({
    labId,
    label: orgLabel(labId),
    rows: byLab.get(labId),
  }));
};

module.exports = {
  LAB_ORDER,
  ORG_LABELS,
  MODEL_CATALOG_NOTE,
  orgLabel,
  formatContextWindow,
  formatPrice,
  formatDate,
  formatFullDate,
  isImageCapable,
  isEmbedding,
  isDecision,
  deriveEndpoints,
  toRow,
  buildRows,
  groupByLab,
};
