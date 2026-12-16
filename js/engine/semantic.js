// Semantic similarity, behind a small provider interface so the engine never
// requires one. A provider is:
//   { id: string, model: string, available(target) -> boolean, scores(target, ids) -> Map<id, cosine> }
// The default is nullSemantic (no provider). precomputedSemantic uses fragrance
// description vectors embedded ahead of time with the same model the analyzers
// run in the browser (scripts/embed-fragrances.mjs), so no service is called.

import { SEMANTIC } from "./config.js";

export const nullSemantic = Object.freeze({ id: "none", model: null, available: () => false, scores: () => new Map() });

function dot(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
function norm(a) { return Math.sqrt(dot(a, a)); }

// store: { model, dims, vectors: { [id]: number[] } }
export function precomputedSemantic(store) {
  if (!store?.vectors || !store.model) return nullSemantic;
  const vectors = new Map(Object.entries(store.vectors).map(([id, v]) => [id, { v, n: norm(v) }]));
  return {
    id: `precomputed:${store.model}`,
    model: store.model,
    available: target => Array.isArray(target.vector) && target.vectorModel === store.model && target.vector.length === store.dims,
    scores(target, ids) {
      const q = target.vector, qn = norm(q);
      const out = new Map();
      if (!qn) return out;
      for (const id of ids) {
        const e = vectors.get(id);
        if (e && e.n) out.set(id, dot(q, e.v) / (qn * e.n));
      }
      return out;
    },
  };
}

// Rescale raw cosines across the eligible catalog to 0..1 (min-max), so the
// semantic channel uses the same range as attribute similarity. Returns null
// when the spread is too small to carry information.
export function normalizeScores(raw, minSpread = SEMANTIC.minSpread) {
  const vals = [...raw.values()];
  if (vals.length < 2) return null;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi - lo < minSpread) return null;
  return new Map([...raw].map(([id, v]) => [id, (v - lo) / (hi - lo)]));
}
