// Keep the Node-only content watcher outside the Edge instrumentation bundle.
export async function register() {
  if (process.env.NODE_ENV === 'development' && process.env.NEXT_RUNTIME === 'nodejs') {
    const { startContentWatcher } = await import('./instrumentation-node');
    await startContentWatcher();
  }
}
