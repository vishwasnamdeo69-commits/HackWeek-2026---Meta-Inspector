// ==========================================================================
// MetaLens — state.js
// Minimal centralized application state with a pub/sub subscription model.
// No module reaches into another module's internals — everything relevant
// flows through here so the app stays predictable and easy to trace.
// ==========================================================================

const listeners = new Set();

const initialState = {
  status: 'idle', // idle | validating | processing | ready | error
  file: null, // raw File object
  fileKind: null, // 'image' | 'pdf'
  previewUrl: null,
  pdfPageCount: null,
  sections: [], // array of { id, title, icon, variant, rows: [{label, value, raw}] }
  rawMetadata: null, // flat object used for JSON export / copy-all
  error: null,
  viewMode: 'cards', // 'cards' | 'json'
  searchTerm: '',
};

let state = { ...initialState };

export function getState() {
  return state;
}

export function setState(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn(state));
}

export function resetState() {
  state = { ...initialState };
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
