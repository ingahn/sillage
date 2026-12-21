// Browser side of the memory analysis engine: sends the memory to the server endpoint
// and validates the analysis that comes back before anything is scored. The memory
// text is never saved in the browser (no localStorage, sessionStorage or analytics).
import { validateAnalysis } from "./memory-analysis-schema.js";

// Set VITE_MEMORY_API_URL at build time when the API lives on another host
export const API_URL = import.meta.env?.VITE_MEMORY_API_URL || "/api/analyze-memory";

export class MemoryError extends Error {
  constructor(code, message, retryable) {
    super(message);
    this.code = code;
    this.retryable = retryable;
  }
}

export async function requestAnalysis(text, { url = API_URL, fetchImpl = globalThis.fetch, timeoutMs = 90_000 } = {}) {
  let res;
  try {
    res = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ memory: text }),
      signal: AbortSignal.timeout(timeoutMs),
      credentials: "omit",
    });
  } catch (err) {
    if (err?.name === "TimeoutError") throw new MemoryError("timeout", "Reading your memory took too long.", true);
    throw new MemoryError("offline", "We couldn't reach the memory reader. Check your connection.", true);
  }

  let body = null;
  try { body = await res.json(); } catch { /* handled below */ }
  if (!res.ok) {
    const e = body?.error;
    throw new MemoryError(e?.code || "analysis_failed", e?.message || "The memory reader had a problem.", e?.retryable ?? res.status >= 500);
  }
  const checked = validateAnalysis(body?.analysis);
  if (!checked.ok) throw new MemoryError("invalid_output", "The reading came back incomplete.", true);
  return checked.value;
}

// The optional refinement after a first set of results: the visitor picks or types how
// the memory felt, and the same server reader reads the memory again with that line added
// (server/memory-analysis/prompt.js, "A feeling the visitor adds"). Nothing is stored.
export const REFINE_FEELINGS = ["Bittersweet", "Comforting", "Romantic", "Nostalgic", "Melancholic", "Liberating", "Exciting", "Peaceful"];
export const FEELING_MAX = 120;

export function withFeeling(memory, feeling) {
  const f = String(feeling || "").replace(/\s+/g, " ").trim().slice(0, FEELING_MAX);
  const base = String(memory || "").replace(/\n+How it felt:[^\n]*$/i, "").trim();
  return f ? `${base}\n\nHow it felt: ${f}` : base;
}
