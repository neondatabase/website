#!/usr/bin/env node
// Refreshes src/app/models.json/data.json from the Neon AI Gateway models listing.
// Never fails the build: on a missing env, a fetch error or an invalid result it
// warns and keeps the committed file, exiting 0 (same policy as update-github-stars.js).
// An invalid or unpriced entry for one model is skipped on its own (see
// skipInvalidModels), so it doesn't hold back updates to the rest.

import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { isDeepStrictEqual } from 'util';

import { buildCatalog, fetchAiGatewayModels, skipInvalidModels } from './lib/ai-gateway-models.mjs';
import { validateCatalog } from './lib/models-catalog.mjs';

dotenv.config({ path: '.env' });

const DIRNAME = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(DIRNAME, '../src/app/models.json/data.json');
const CAPABILITIES_PATH = path.resolve(DIRNAME, '../src/app/models/capabilities.json');
const PREFIX = 'AI Gateway models:';

async function main() {
  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  if (!baseUrl || !token) {
    console.log(`${PREFIX} AI Gateway env not set; keeping committed models data`);
    return;
  }

  const committed = JSON.parse(fs.readFileSync(OUT_PATH, 'utf8'));
  const committedModels = committed.neon.models;
  const committedCount = Object.keys(committedModels).length;

  const items = await fetchAiGatewayModels({ baseUrl, token });
  if (items.length === 0 || items.length < committedCount / 2) {
    console.warn(
      `${PREFIX} listing has ${items.length} models vs ${committedCount} committed; ` +
        'looks partial, keeping committed models data'
    );
    return;
  }

  // /models serves every id in capabilities.json with its data.json entry, so a
  // model the listing dropped keeps its committed entry until it is re-probed out.
  const capabilities = JSON.parse(fs.readFileSync(CAPABILITIES_PATH, 'utf8'));
  const servedIds = capabilities.models.map((m) => m.id);
  const listed = new Set(items.map((item) => item.id));
  const retained = servedIds.filter((id) => id in committedModels && !listed.has(id));
  if (retained.length) {
    console.warn(
      `${PREFIX} not in the listing but still in capabilities.json, kept as committed: ` +
        retained.join(', ')
    );
  }

  const { catalog, skipped } = skipInvalidModels(
    buildCatalog(items, committed, servedIds),
    committed
  );
  for (const { id, reason, kept } of skipped) {
    console.warn(
      `${PREFIX} skipped the listing entry for ${id} (${kept ? 'kept as committed' : 'not published'}): ${reason}`
    );
  }
  const errors = validateCatalog(catalog);
  if (errors.length > 0) {
    console.warn(`${PREFIX} generated catalog is invalid; keeping committed models data`);
    for (const err of errors.slice(0, 5)) console.warn(`  ${err}`);
    return;
  }

  // A no-op refresh must not reformat the prettier-formatted committed file.
  if (isDeepStrictEqual(catalog, committed)) {
    console.log(`${PREFIX} no changes; keeping committed models data`);
    return;
  }

  // Write-then-rename: a crash mid-write must not leave a truncated catalog.
  const tmp = `${OUT_PATH}.tmp`;
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(catalog, null, 2)}\n`);
    fs.renameSync(tmp, OUT_PATH);
  } catch (error) {
    fs.rmSync(tmp, { force: true });
    throw error;
  }

  const models = catalog.neon.models;
  const ids = Object.keys(models);
  const added = ids.filter((id) => !(id in committedModels));
  const dropped = Object.keys(committedModels).filter((id) => !(id in models));
  const changed = ids.filter(
    (id) =>
      id in committedModels && JSON.stringify(models[id]) !== JSON.stringify(committedModels[id])
  );
  console.log(
    `${PREFIX} updated ${ids.length} models (${changed.length} changed, ` +
      `added [${added.join(', ')}], dropped [${dropped.join(', ')}])`
  );
}

main().catch((error) => {
  const code = error.cause?.code ? ` (${error.cause.code})` : '';
  console.warn(`${PREFIX} ${error.message}${code}; keeping committed models data`);
});
