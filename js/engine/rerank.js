// Contextual reranking. The numeric engine picks a shortlist; a reranker (Claude,
// behind a server endpoint) reads the shortlist and the structured input and
// returns a contextual score and a short reason per candidate. Its output is
// untrusted: only shortlist IDs survive, duplicates are dropped, scores are
// clamped, and the numeric score keeps most of the weight.
//
// A reranker is: { id: string, rerank(request) -> Promise<raw response> }.

import { RERANK } from "./config.js";

const r3 = x => Math.round(x * 1000) / 1000;

// What the browser sends: the input kind, the structured target (numbers in the
// fragrance vocabulary), the shortlist IDs with their numeric scores, and the
// person's own words when they typed some. The server looks the candidates up
// in its own copy of the catalog, so the client never supplies fragrance text.
export function buildRerankRequest(kind, targetSummary, shortlist, context = {}) {
  return {
    kind,
    inputText: typeof context.inputText === "string" ? context.inputText.slice(0, 600) : null,
    target: targetSummary,
    shortlist: shortlist.map(c => ({ id: c.id, numericScore: r3(c.score) })),
  };
}

// raw: { rankings: [{ id, score, reason, lens? }] } from the reranker.
// Returns { byId: Map<id, {score, reason, lens}>, dropped: [...] }.
export function validateRerank(raw, shortlistIds) {
  const allowed = new Set(shortlistIds);
  const byId = new Map();
  const dropped = [];
  const rows = Array.isArray(raw?.rankings) ? raw.rankings : [];
  for (const row of rows) {
    const id = typeof row?.id === "string" ? row.id : null;
    if (!id || !allowed.has(id)) { dropped.push({ id: row?.id ?? null, why: "not in shortlist" }); continue; }
    if (byId.has(id)) { dropped.push({ id, why: "duplicate" }); continue; }
    const s = Number(row.score);
    if (!Number.isFinite(s)) { dropped.push({ id, why: "score not a number" }); continue; }
    byId.set(id, {
      score: Math.max(0, Math.min(1, s)),
      reason: typeof row.reason === "string" ? row.reason.slice(0, 280) : "",
      lens: ["emotional", "sensory", "atmospheric", "narrative"].includes(row.lens) ? row.lens : null,
    });
  }
  return { byId, dropped };
}

// final = numericWeight x numeric (relative to the leader) + contextWeight x contextual.
// Candidates the reranker skipped keep their numeric score as their contextual one,
// so silence neither helps nor hurts. Nobody passes the numeric leader unless their
// own numeric score is within overtakeFloor of it.
export function combineScores(shortlist, validated, opts = RERANK) {
  const top = Math.max(...shortlist.map(c => c.score));
  const leader = shortlist[0]?.id;
  const rows = shortlist.map(c => {
    const numeric = top > 0 ? c.score / top : c.score;
    const ctx = validated?.byId.get(c.id);
    const contextual = ctx ? ctx.score : numeric;
    return { id: c.id, numeric, contextual, reranked: !!ctx, reason: ctx?.reason ?? null, combined: opts.numericWeight * numeric + opts.contextWeight * contextual };
  });
  const leaderRow = rows.find(r => r.id === leader);
  if (leaderRow) for (const r of rows) {
    if (r.id !== leader && r.numeric < opts.overtakeFloor && r.combined >= leaderRow.combined) r.combined = leaderRow.combined - 1e-6;
  }
  return rows;
}

// Reranking is optional and off by default. The site uses it only when the build sets
// VITE_RERANK_URL to the rerank endpoint (an https URL, or a same-site path starting with
// "/"); anything else means numeric ranking only, with no request and no cost.
export function rerankerFromEnv(env = {}, opts = {}) {
  const url = typeof env.VITE_RERANK_URL === "string" ? env.VITE_RERANK_URL.trim() : "";
  if (!url || !(/^https:\/\//.test(url) || /^\/[^/]/.test(url))) return null;
  return httpReranker(url, opts);
}

// Browser side: POST to a configured endpoint (the API key stays on the server).
export function httpReranker(url, { timeoutMs = RERANK.timeoutMs, fetchImpl = globalThis.fetch } = {}) {
  return {
    id: `http:${url}`,
    async rerank(request) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), timeoutMs);
      try {
        const res = await fetchImpl(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(request), signal: ctl.signal });
        if (!res.ok) throw new Error(`rerank endpoint answered ${res.status}`);
        return await res.json();
      } finally { clearTimeout(timer); }
    },
  };
}
