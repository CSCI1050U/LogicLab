// Loaded via `node --test --import ./tests/setup.js`.
//
// sim.js is written for the browser and touches `window` and `localStorage`
// at import time (it creates a starting tab). These stubs let the engine be
// imported and tested in Node with no browser and no test framework.

globalThis.window = {
  innerWidth: 1200,
  innerHeight: 800,
  addEventListener() {},
  removeEventListener() {},
};

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => void store.clear(),
};

globalThis.document = {
  createElement: () => ({ click() {}, setAttribute() {}, style: {} }),
  body: { appendChild() {}, removeChild() {} },
};
