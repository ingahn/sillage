// Describe a memory reads with Claude on the server first. When that reader can't answer,
// the on-device reader (js/analyze-memory.js) may step in. These rules decide when it may,
// and whether its reading is good enough to match. Both readers feed the same shared
// engine (js/engine/), so a local reading is never a separate matching path.

// Server or network trouble the visitor can't fix: reading on the device is worth a try.
const FALL_BACK = new Set([
  "offline",          // no network or the server didn't answer
  "timeout",          // the server took too long
  "unavailable",      // no API key or no server configured
  "busy",             // Claude rate limit
  "rate_limited",     // this visitor's limit or the daily budget
  "internal",         // server error
  "analysis_failed",  // Claude error, or no memory server at this address (static hosting)
  "invalid_output",   // the reading failed validation
  "incomplete",       // the reading was cut short
]);
// Never fall back on: too_short, too_long, invalid_input (the visitor can fix the text) and
// declined (Claude chose not to read it, and a second reader must not override that).
// A too_vague or not_a_memory reading is an answer, not a failure: it asks for more.

export function canFallBack(err) {
  return !!err && FALL_BACK.has(err.code);
}

// The on-device reader needs WebAssembly to run its small embedding model.
export function localReaderSupported(g = globalThis) {
  return typeof g.WebAssembly === "object" && typeof g.fetch === "function";
}

// A local reading must carry the semantic model's reading of the whole memory. Without it,
// only the word lists would speak, which is the single-keyword matching Sillage left
// behind, so there is no match. A reading with too little to go on asks for more.
export function judgeLocalReading(analysis) {
  if (!analysis?.profile?.vector) return { ok: false, reason: "no_model" };
  if (analysis.ambiguous) return { ok: false, reason: "too_vague" };
  return { ok: true };
}
