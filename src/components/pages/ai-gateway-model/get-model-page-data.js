import capabilities from 'app/models/capabilities.json';
import { resolveModel } from 'app/models/resolve';
import modelsData from 'app/models.json/data.json';
import { getLanguagesForMode } from 'components/pages/doc/ai-gateway-model-index/model-examples';
import * as modelRows from 'components/pages/doc/ai-gateway-model-index/model-rows';

// Everything a model landing page shows about the model comes from the same two
// files that drive /models and /docs/ai-gateway/models/<id>: the catalog
// (refreshed from GET /v1/models on every build) and the measured capabilities.
// Returns null when the gateway no longer serves the model, so the page can 404
// instead of publishing stale numbers.
const getModelPageData = (modelId) => {
  const row = modelRows.buildRows(modelsData.neon, capabilities).find(({ id }) => id === modelId);
  const model = modelsData.neon.models[modelId];
  if (!row || !model || !row.hasMeasuredCapabilities) return null;

  const resolved = resolveModel(modelsData, capabilities, modelId, 'chat');
  const examples = getLanguagesForMode({ text: resolved?.examples ?? [] }, 'text');

  return { row, model, examples };
};

export default getModelPageData;
