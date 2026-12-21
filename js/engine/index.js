// Shared fragrance recommendation engine for Music match and Describe a memory.
//
//   const catalog = buildCatalog(fragrancesDoc, vocab, { perfumes, semantic });
//   const target = fromAnalysis(vocab, "song", analysis);   // or build one directly
//   const result = recommend(target, catalog);               // numeric only, synchronous
//   const result = await recommendWithRerank(target, catalog, { reranker });
//
// Ranking uses only profile similarity, coverage, contradictions and semantic
// similarity. Popularity, brand and alphabetical order never rank; ties break
// on coverage, then profile confidence, then a stable hash of the ID.

import { GROUP_WEIGHTS, SCORE_GROUPS, SCORING, RERANK, PICKS } from "./config.js";
import { compareProfiles, contradictionPenalty, profileCosine } from "./similarity.js";
import { nullSemantic, normalizeScores } from "./semantic.js";
import { validateTarget, summarizeTarget } from "./target.js";
import { buildRerankRequest, validateRerank, combineScores } from "./rerank.js";

export { fromAnalysis, fromSongAnalysis, fromMemoryAnalysis, fromClaudeMemoryAnalysis, fromClaudeSongReading, SONG_LAYER_WEIGHTS, validateTarget, summarizeTarget } from "./target.js";
export { precomputedSemantic, nullSemantic } from "./semantic.js";
export { httpReranker } from "./rerank.js";

const r3 = x => Math.round(x * 1000) / 1000;

// FNV-1a: a fixed, arbitrary order for exact ties that is not alphabetical
export function stableHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h;
}

// The scent-scales view of a v1 profile, for js/explain.js (editorial.emotions etc.)
function editorialView(p) {
  const t = p.textural || {}, o = p.olfactory || {}, d = p.dimensions || {};
  return {
    emotions: { ...(p.emotional || {}) },
    atmospheres: { ...(p.atmospheric || {}) },
    textures: {
      watery: t.watery ?? 0, mineral: t.mineral ?? 0, powdery: t.powdery ?? 0, creamy: t.creamy ?? 0, crisp: t.crisp ?? 0, velvety: t.velvety ?? 0,
      airy: d.airiness != null ? Math.max(0, (d.airiness - .5) * 2) : 0,
      smoky: o.smoky ?? 0, resinous: o.resinous ?? 0, gourmand: o.gourmand ?? 0, green: o.green ?? 0, earthy: o.earthy ?? 0,
    },
    sensory: { ...d },
  };
}

// Compact profile summary (top attributes per group) for the reranker prompt
export function profileSummary(p) {
  const pick = (g, n = 4) => Object.entries(p[g] || {}).filter(([, v]) => v != null && v >= .3).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${k} ${r3(v)}`);
  return {
    emotional: pick("emotional"), atmospheric: pick("atmospheric", 3), textural: pick("textural", 3),
    olfactory: pick("olfactory", 5), narrative: pick("narrative", 3), dimensions: Object.entries(p.dimensions || {}).filter(([, v]) => v != null).map(([k, v]) => `${k} ${r3(v)}`),
  };
}

// fragrancesDoc: data/fragrances.json. perfumes: the site's live perfume list
// (same IDs); used for cards and explanations. semantic: a provider or nullSemantic.
export function buildCatalog(fragrancesDoc, vocab, { perfumes = null, semantic = nullSemantic } = {}) {
  const live = new Map((perfumes || []).map(p => [p.id, p]));
  const items = fragrancesDoc.fragrances.map(f => {
    const perfume = live.get(f.id) || f.catalog?.perfume || { id: f.id, name: f.id, notes: [] };
    return {
      id: f.id,
      name: perfume.name,
      brand: perfume.brand,
      status: f.profile?.status ?? "pending",
      confidence: f.profile?.confidence ?? 0,
      profile: f.profile || {},
      editorial: { ...editorialView(f.profile || {}), ...(f.catalog?.card?.nick ? { nickname: f.catalog.card.nick } : {}) },
      description: f.profile?.semanticDescription ?? perfume.blurb ?? "",
      perfume,
      hash: stableHash(f.id),
    };
  });
  return { vocab, items, byId: new Map(items.map(i => [i.id, i])), semantic, facts: Object.fromEntries(items.map(i => [i.id, i.perfume])) };
}

// Group weights after input confidence: a group the input is unsure of gives
// its weight to the groups it is sure of. Semantic counts only when available.
// multipliers: optional { group: factor } from a reading lens or feedback tuning.
export function effectiveWeights(kind, target, semanticAvailable, multipliers = {}) {
  const base = GROUP_WEIGHTS[kind] || GROUP_WEIGHTS.memory;
  const raw = {};
  for (const [g, w] of Object.entries(base)) {
    const c = g === "semantic" ? (semanticAvailable ? target.confidence?.semantic ?? 0 : 0) : target.confidence?.[g] ?? 0;
    const hasValues = g === "semantic" || Object.values(target.groups[SCORE_GROUPS[g]] || {}).some(v => v != null);
    raw[g] = c >= SCORING.minGroupConfidence && hasValues ? w * c * (multipliers[g] ?? 1) * (target.emphasis?.[g] ?? 1) : 0;
  }
  const sum = Object.values(raw).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(raw).map(([g, w]) => [g, sum ? r3(w / sum) : 0]));
}

function compareCandidates(a, b) {
  return b.score - a.score || b.coverage - a.coverage || b.confidence - a.confidence || a.hash - b.hash;
}

// Scores every eligible fragrance. Returns { weights, scored, excluded, semanticUsed }.
export function scoreCatalog(target, catalog, { multipliers = {} } = {}) {
  const errors = validateTarget(catalog.vocab, target);
  if (errors.length) throw new Error(`invalid target profile: ${errors.slice(0, 5).join("; ")}`);

  const eligible = [], excluded = [];
  for (const it of catalog.items) {
    if (SCORING.excludeStatuses.includes(it.status)) excluded.push({ id: it.id, why: `profile ${it.status}` });
    else eligible.push(it);
  }

  let semantic = null;
  if (catalog.semantic.available(target)) semantic = normalizeScores(catalog.semantic.scores(target, eligible.map(i => i.id)));
  const weights = effectiveWeights(target.kind, target, !!semantic, multipliers);

  const scored = [];
  for (const it of eligible) {
    const { sims, coverage } = compareProfiles(target, it.profile, weights);
    if (coverage < SCORING.minCoverage) { excluded.push({ id: it.id, why: `coverage ${r3(coverage)}` }); continue; }
    if (semantic) sims.semantic = semantic.get(it.id) ?? null;
    // Weighted mean over groups that produced a similarity
    let num = 0, den = 0;
    for (const [g, w] of Object.entries(weights)) {
      if (w > 0 && sims[g] != null) { num += w * sims[g]; den += w; }
    }
    const similarity = den ? num / den : 0;
    const coverageFactor = 1 - SCORING.coveragePenalty * (1 - coverage);
    const contra = contradictionPenalty(target, it.profile);
    const score = similarity * coverageFactor - contra.total;
    scored.push({ id: it.id, score, similarity, coverage, coverageFactor, penalty: contra.total, contradictions: contra.hits, sims, confidence: it.confidence, hash: it.hash });
  }
  scored.sort(compareCandidates);
  return { weights, scored, excluded, semanticUsed: semantic ? catalog.semantic.id : null };
}

// Lens similarity for the third pick: the strongest of sensory, atmospheric,
// narrative, each rescaled within the shortlist so no lens wins on range alone.
function lensScores(shortlist, lenses) {
  const out = new Map(shortlist.map(c => [c.id, {}]));
  for (const lens of lenses) {
    const vals = shortlist.map(c => c.sims[lens]).filter(v => v != null);
    if (!vals.length) continue;
    const lo = Math.min(...vals), hi = Math.max(...vals);
    for (const c of shortlist) {
      const v = c.sims[lens];
      if (v != null) out.get(c.id)[lens] = hi > lo ? (v - lo) / (hi - lo) : 1;
    }
  }
  return out;
}

// Default roles for picks 2 and 3: an emotional interpretation, then the
// strongest of the sensory, atmospheric and narrative readings.
export const DEFAULT_ROLES = [
  { role: "emotional", lenses: ["emotional"] },
  { role: "atmospheric", lenses: ["sensory", "atmospheric", "narrative"] },
];

// Three unique picks: the strongest overall (never randomized), then one pick
// per role, each chosen from candidates above a relevance floor with a soft
// diversity penalty. A role's lens score is the best of its lenses, each
// rescaled within the shortlist so no lens wins on range alone.
export function selectPicks(ranked, catalog, weights, roles = DEFAULT_ROLES) {
  if (!ranked.length) return [];
  const topFinal = ranked[0].final;
  const rel = x => (topFinal > 0 ? x / topFinal : x);
  const chosen = [{ role: "overall", lens: "overall", row: ranked[0], roleScore: ranked[0].final }];
  const allLenses = [...new Set(roles.flatMap(r => r.lenses))];
  const lens = lensScores(ranked, allLenses);

  for (const { role, lenses } of roles) {
    const usable = lenses.filter(l => (weights[l] || 0) > 0);
    const use = usable.length ? usable : lenses;
    const taken = new Set(chosen.map(c => c.row.id));
    const pool = ranked.filter(c => !taken.has(c.id));
    if (!pool.length) break;
    const floor = PICKS.relevanceFloor * topFinal;
    const relevant = pool.filter(c => c.final >= floor);
    // Nothing clears the floor (one fragrance dominates): take the strongest remaining, flagged
    const candidates = relevant.length ? relevant : pool.slice(0, 1);
    let best = null;
    for (const c of candidates) {
      const ls = lens.get(c.id);
      let lensName = use[0], lensVal = -1;
      for (const l of use) if ((ls[l] ?? -1) > lensVal) { lensVal = ls[l]; lensName = l; }
      lensVal = Math.max(0, lensVal);
      const item = catalog.byId.get(c.id);
      const overlap = Math.max(0, ...chosen.map(ch => profileCosine(item.profile, catalog.byId.get(ch.row.id).profile)));
      const sameBrand = chosen.some(ch => catalog.byId.get(ch.row.id).brand === item.brand) ? PICKS.sameBrand : 0;
      const rs = PICKS.roleMix * lensVal + (1 - PICKS.roleMix) * rel(c.final) - PICKS.diversity * overlap - sameBrand;
      const better = !best || rs > best.roleScore + 1e-12 || (Math.abs(rs - best.roleScore) <= 1e-12 && compareCandidates({ ...c, score: c.final }, { ...best.row, score: best.row.final }) < 0);
      if (better) best = { role, lens: lensName, row: c, roleScore: rs, overlap, belowFloor: !relevant.length };
    }
    chosen.push(best);
  }
  return chosen;
}

function noteLines(row) {
  const lines = row.contradictions.map(h => `penalty: ${h.label} (${r3(h.amount)})`);
  if (row.coverage < 1) lines.push(`coverage ${Math.round(row.coverage * 100)}%`);
  if (row.reason) lines.push(`context: ${row.reason}`);
  return lines;
}

// Assemble the public result. Shape is compatible with js/explain.js and
// js/match-log.js: weights, candidates[], picks[{role, id, perfume, profile.editorial, final, notes}].
function assemble(target, catalog, base, ranked, rerankInfo, roles) {
  const picks = selectPicks(ranked, catalog, base.weights, roles);
  const initialRank = new Map(base.scored.map((c, i) => [c.id, i + 1]));
  const candidates = ranked.map((c, i) => ({
    rank: i + 1,
    numericRank: initialRank.get(c.id),
    id: c.id,
    initial: r3(c.score),
    final: r3(c.final),
    bonus: r3(Math.max(0, c.final - c.numericNorm)),
    penalty: r3(c.penalty),
    coverage: r3(c.coverage),
    contextual: c.contextual == null ? null : r3(c.contextual),
    sims: Object.fromEntries(Object.entries(c.sims).map(([k, v]) => [k, v == null ? null : r3(v)])),
    notes: noteLines(c),
  }));
  return {
    engine: "sillage-engine/1",
    kind: target.kind,
    weights: base.weights,
    useGenre: false,
    semantic: base.semanticUsed,
    rerank: rerankInfo,
    excluded: base.excluded,
    total: base.scored.length,
    candidates,
    picks: picks.map(p => {
      const it = catalog.byId.get(p.row.id);
      return {
        role: p.role, lens: p.lens, id: p.row.id,
        perfume: it.perfume,
        profile: { editorial: it.editorial, v1: it.profile },
        final: r3(p.row.final), roleScore: r3(p.roleScore),
        // The perfume's own score against the target, not relative to the leader
        absolute: r3(p.row.score),
        sims: candidates.find(c => c.id === p.row.id).sims,
        notes: noteLines(p.row),
        reason: p.row.reason ?? null,
        belowFloor: !!p.belowFloor,
      };
    }),
  };
}

// A match percentage: the engine's absolute score for one perfume (profile similarity
// times coverage, minus contradiction penalties), as a whole number from 0 to 100. Never
// the leader-relative score, which always gives the top pick 100, and never rescaled.
// It says how closely a perfume's profile matches the reading, not a probability.
export const matchPercent = score => Math.round(Math.max(0, Math.min(1, Number(score) || 0)) * 100);

// Score relative to the leader; falls back to the raw score when the leader is not positive
export const relative = (s, top) => (top > 0 ? s / top : s);

function shortlistOf(base, size) {
  return base.scored.slice(0, size);
}

// Numeric-only recommendation (no reranker). Deterministic.
// options: shortlist size, multipliers (lens / tuning), roles for picks 2 and 3
export function recommend(target, catalog, { shortlist = SCORING.shortlistSize, multipliers = {}, roles = DEFAULT_ROLES } = {}) {
  const base = scoreCatalog(target, catalog, { multipliers });
  const list = shortlistOf(base, shortlist);
  const top = list[0]?.score ?? 0;
  const ranked = list.map(c => ({ ...c, numericNorm: relative(c.score, top), contextual: null, final: relative(c.score, top), reason: null }));
  return assemble(target, catalog, base, ranked, { used: false, reason: "no reranker configured" }, roles);
}

// Numeric shortlist, then contextual reranking. Any reranker failure falls
// back to the numeric order, so the feature never breaks on the network.
export async function recommendWithRerank(target, catalog, { reranker = null, shortlist = RERANK.shortlist, inputText = null, multipliers = {}, roles = DEFAULT_ROLES } = {}) {
  if (!reranker) return recommend(target, catalog, { shortlist, multipliers, roles });
  const base = scoreCatalog(target, catalog, { multipliers });
  const list = shortlistOf(base, shortlist);
  const request = buildRerankRequest(target.kind, summarizeTarget(target), list, { inputText });
  let validated = null, info;
  try {
    const raw = await reranker.rerank(request);
    validated = validateRerank(raw, list.map(c => c.id));
    info = { used: true, by: reranker.id, returned: validated.byId.size, dropped: validated.dropped };
  } catch (err) {
    info = { used: false, by: reranker.id, reason: `reranker failed: ${err.message}` };
  }
  const combined = new Map(combineScores(list, validated).map(r => [r.id, r]));
  const ranked = list.map(c => {
    const r = combined.get(c.id);
    return { ...c, numericNorm: r.numeric, contextual: validated ? r.contextual : null, final: r.combined, reason: r.reason };
  }).sort((a, b) => b.final - a.final || compareCandidates(a, b));
  return assemble(target, catalog, base, ranked, info, roles);
}
