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
// Words that say the memory turns on an event: "after I quit", "because she left".
const EVENT_CUE = /\b(after|because|since|right before|the day (i|we|she|he|they))\b/;

export function judgeLocalReading(analysis) {
  if (!analysis?.profile?.vector) return { ok: false, reason: "no_model" };
  if (analysis.ambiguous) return { ok: false, reason: "too_vague" };
  // The on-device reader matches words, not meaning. When a memory turns on something that
  // happened ("after ...", "because ...") and the reader couldn't name it, it falls back to a
  // word or two for the mood, which can be badly wrong ("a job that made me miserable" read
  // as a sad ride home). A memory of a scene or a mood, with no such turn, is fine.
  if (!analysis.centralEvent) {
    const turns = EVENT_CUE.test(String(analysis.input || "").toLowerCase());
    const described = (analysis.inferred || []).some(x => x.kind === "described");
    const named = (analysis.explicit || []).filter(x => x.kind === "feeling").length;
    if ((turns || described) && named < 2) return { ok: false, reason: "no_center" };
  }
  return { ok: true };
}
