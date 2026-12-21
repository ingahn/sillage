// Describe a memory: turns Claude's validated reading (js/memory-analysis-schema.js)
// into three perfumes with the shared recommendation engine (js/engine/).
//
// Claude only describes the memory; it never sees or chooses perfume ids. The engine
// scores the reading against the fragrance database (data/fragrances.json), and
// fromClaudeMemoryAnalysis keeps the reading's confidence: items under the minimum
// count for nothing, inferred items count less than stated ones, no single item may
// dominate its group, and anything the reading did not mention stays unknown.
import { buildCatalog, recommend, fromClaudeMemoryAnalysis, validateTarget, matchPercent } from "./engine/index.js";
import { NOTE_LEXICON, WORDS } from "./scent-scales.js";
import { MIN_CONFIDENCE } from "./memory-analysis-schema.js";

// Reading lens weights (js/interpretation.js) use the site's group names.
// "semantic" has no counterpart: a Claude reading carries no embedding.
const LENS_GROUP = { emotions: "emotional", atmospheres: "atmospheric", textures: "textural", sensory: "sensory", notes: "olfactory" };

// Pick 2 follows the feeling, pick 3 the setting: place, air and texture.
// (A Claude reading has no narrative group, so it is left out of the setting role.)
export const MEMORY_ROLES = [
  { role: "emotional", lenses: ["emotional"] },
  { role: "atmospheric", lenses: ["atmospheric", "sensory", "textural"] },
];

export function lensMultipliers(lensWeights = {}) {
  return Object.fromEntries(Object.entries(lensWeights).filter(([k]) => LENS_GROUP[k]).map(([k, v]) => [LENS_GROUP[k], v]));
}

export function createMemoryCatalog({ fragrancesDoc, vocab, perfumes = null }) {
  return buildCatalog(fragrancesDoc, vocab, { perfumes });
}

const notesForAccord = (notes, accord) => notes.filter(n => NOTE_LEXICON.some(r => r.acc === accord && r.re.test(n.toLowerCase())));

// How much a fragrance has what one target item asks for, from 0 to 1
function amount(item, group, key) {
  const p = item.profile;
  if (group === "accords") return notesForAccord(item.perfume.notes || [], key).length ? 1 : 0;
  if (group === "emotions") return p.emotional?.[key] ?? 0;
  if (group === "atmospheres") return p.atmospheric?.[key] ?? 0;
  if (key === "airy") return p.dimensions?.airiness ?? 0;
  return p.textural?.[key] ?? p.olfactory?.[key] ?? 0;
}

// The parts of the reading this fragrance answers best, for the explanation.
// Uses the fragrance's own profile and listed notes, never the memory's words.
export function reasonsFor(analysis, item, max = 3) {
  const t = analysis.target;
  const items = [
    ...t.emotions.map(x => ({ group: "emotions", key: x.dimension, src: x })),
    ...t.textures.map(x => ({ group: "textures", key: x.dimension, src: x })),
    ...t.atmospheres.map(x => ({ group: "atmospheres", key: x.dimension, src: x })),
    ...t.accords.map(x => ({ group: "accords", key: x.accord, src: x })),
  ].filter(x => x.src.confidence >= MIN_CONFIDENCE);
  return items
    .map(x => ({ ...x, m: amount(item, x.group, x.key), w: x.src.weight * x.src.confidence * (x.src.basis === "inferred" ? 0.8 : 1) }))
    .filter(x => x.m >= 0.35)
    .sort((a, b) => b.w * b.m - a.w * a.m || a.key.localeCompare(b.key))
    .slice(0, max)
    .map(x => ({ group: x.group, key: x.key, word: WORDS[x.key] || x.key, notes: x.group === "accords" ? notesForAccord(item.perfume.notes || [], x.key) : [] }));
}

// The engine's ranked shortlist (best first) for a validated analysis
export function rankMemory(catalog, analysis, { lens = {} } = {}) {
  const target = fromClaudeMemoryAnalysis(catalog.vocab, analysis);
  return recommend(target, catalog, { multipliers: lensMultipliers(lens), roles: MEMORY_ROLES }).candidates.map(c => c.id);
}

// The shared engine's result for a validated analysis: the same object Music match gets
// (engine "sillage-engine/1": weights, candidates, picks...). Each of the three distinct picks,
// in the order overall, emotional, atmospheric, also carries score (its final score) and
// reasons (what it answers in the reading) and percent, from the engine's absolute score
// exactly as Music match computes it (never the leader-relative score). Deterministic.
export function matchMemory(catalog, analysis, { lens = {} } = {}) {
  const target = fromClaudeMemoryAnalysis(catalog.vocab, analysis);
  const errors = validateTarget(catalog.vocab, target);
  if (errors.length) throw new Error(`memory target is invalid: ${errors.join("; ")}`);
  const result = recommend(target, catalog, { multipliers: lensMultipliers(lens), roles: MEMORY_ROLES });
  return {
    ...result,
    reader: "claude",
    picks: result.picks.map(p => ({ ...p, score: p.final, percent: matchPercent(p.absolute), reasons: reasonsFor(analysis, catalog.byId.get(p.id)) })),
  };
}
