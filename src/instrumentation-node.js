import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function startContentWatcher() {
  // Load the watcher from the checkout, not a copy bundled under .next/.
  const watcherUrl = pathToFileURL(
    join(fileURLToPath(import.meta.url), '..', '..', 'scripts', 'watch-content.mjs')
  ).href;
  await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ watcherUrl);
}
