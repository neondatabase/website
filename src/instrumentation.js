// Next.js calls register() once when the server process starts. We use it to
// boot the content live-reload watcher in-process during development.
//
// Server-only, so no client-bundle impact. Next.js also compiles this file for
// the Edge runtime, so the Node.js code lives in instrumentation-node.js and is
// imported only when NEXT_RUNTIME === 'nodejs' (see "Importing runtime-specific
// code" in the Next.js instrumentation guide).
export async function register() {
  if (process.env.NODE_ENV !== 'development') return;
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { startContentWatcher } = await import('./instrumentation-node');
    await startContentWatcher();
  }
}
