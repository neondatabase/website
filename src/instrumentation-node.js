import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Node.js-only half of instrumentation.js. Kept in its own file so the Edge
// compile of instrumentation.js never sees the node: imports.
//
// The import below is marked webpack/turbopack-ignore, so the watcher and `ws`
// do not make it to the build.
export async function startContentWatcher() {
  const watcherUrl = pathToFileURL(
    join(fileURLToPath(import.meta.url), '..', '..', 'scripts', 'watch-content.mjs')
  ).href;
  await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ watcherUrl);
}
