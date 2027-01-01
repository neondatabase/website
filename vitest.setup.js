import '@testing-library/jest-dom/vitest';

// happy-dom 21 added the Web Animations API. framer-motion then runs native animations, and
// canceling one on unmount rejects a promise nothing handles, which fails the run. Remove it so
// framer-motion keeps its JavaScript animations, as it did with happy-dom 20.
if (typeof Element !== 'undefined') delete Element.prototype.animate;

// Some vitest workers (pure Node environment) don't expose localStorage.
// Provide a no-op shim so tests that call localStorage.clear() don't crash.
if (typeof localStorage === 'undefined') {
  const store = {};
  global.localStorage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    },
  };
}
