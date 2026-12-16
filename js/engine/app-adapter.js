// Connects the shared engine to the site's existing result layer (lens picker,
// js/compose-result.js, js/explain.js, js/match-log.js) without changing it.
// The engine speaks the fragrance vocabulary; those modules speak the older
// scent-scales group names, so this file translates in both directions.

import { buildCatalog, recommend, recommendWithRerank, fromAnalysis, precomputedSemantic, nullSemantic } from "./index.js";
import { contradictionPenalty } from "./similarity.js";
import { accordsFor } from "../scent-scales.js";
import { getLens } from "../interpretation.js";

// scent-scales group name -> engine score group
const TO_ENGINE = { emotions: "emotional", atmospheres: "atmospheric", sensory: "sensory", textures: "textural", notes: "olfactory", semantic: "semantic" };
const TO_APP = Object.fromEntries(Object.entries(TO_ENGINE).map(([a, e]) => [e, a]));
// The group names lenses and feedback tuning may weight (js/interpretation.js)
export const APP_GROUPS = Object.keys(TO_ENGINE);

// A lens's secondary readings -> engine pick roles
const FACET_ROLE = {
  emotional: { role: "emotional", lenses: ["emotional"] },
  atmospheric: { role: "atmospheric", lenses: ["atmospheric", "textural", "narrative"] },
  sonic: { role: "sonic", lenses: ["sensory", "textural"] },
  semantic: { role: "semantic", lenses: ["semantic", "narrative"] },
};

// Contradiction rule -> the phrasing compose-result.js already explains to visitors
function misfitNote(hit, target, profile) {
  const d = (k) => (profile.dimensions?.[k] ?? .5) - (target.groups.dimensions?.[k] ?? .5);
  switch (hit.id) {
    case "temperature": return `temperature clash (${Math.abs(d("temperature")).toFixed(2)})`;
    case "sweetness": return d("sweetness") > 0 ? "much sweeter than the input" : "too dry for a sweet input";
    case "density": return d("density") > 0 ? "much heavier than the input" : "much sheerer than the input";
    case "intensity": return d("intensity") > 0 ? "too loud for a quiet input" : "too quiet for an intense input";
    case "grief-vs-party": case "grief-vs-play": case "loss-vs-party": return "too cheerful for a sad input";
    case "solitude-vs-crowd": return "too social for a solitary moment";
    case "calm-vs-club": return "too lively for a calm moment";
    case "winter-vs-beach": return "too summery for a winter scene";
    case "beach-vs-winter": return "too wintry for a beach scene";
    default: return `too far from the input: ${hit.label}`;
  }
}

function positiveNotes(analysis, item) {
  const out = [];
  const prof = analysis.profile || {};
  const named = Object.entries(prof.notes || {}).filter(([, w]) => w >= .8).map(([n]) => n.toLowerCase());
  const hit = (item.perfume.notes || []).filter(n => named.includes(n.toLowerCase()));
  if (hit.length) out.push(`has the ${hit.join(" and ")} you named`);
  const mainAtm = Object.entries(prof.atmospheres || {}).filter(([, v]) => v >= .4).sort((a, b) => b[1] - a[1])[0]?.[0];
  const theirs = Object.entries(item.profile.atmospheric || {}).filter(([, v]) => v >= .25).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  if (mainAtm && theirs.includes(mainAtm)) out.push(`shares its ${mainAtm} atmosphere`);
  const secondary = (analysis.secondaryEmotions || []).filter(x => x.score >= .2);
  if (secondary.length && secondary.every(x => (item.profile.emotional?.[x.emotion] ?? 0) >= x.score * .6)) out.push(`also carries ${secondary.map(x => x.emotion).join(", ")}`);
  return out;
}

const renameKeys = (obj, map) => Object.fromEntries(Object.entries(obj || {}).filter(([k]) => map[k]).map(([k, v]) => [map[k], v]));

// catalog: the shared catalog from js/catalog.js (the site passes this), or build one from
// perfumes (the live list), fragrancesDoc (data/fragrances.json), vocab (data/vocabulary.v1.json)
// and embeddings (data/scent-embeddings.json, or null).
export function createAppEngine({ catalog = null, perfumes, fragrancesDoc, vocab, embeddings = null, reranker = null }) {
  catalog ||= buildCatalog(fragrancesDoc, vocab, { perfumes, semantic: embeddings ? precomputedSemantic(embeddings) : nullSemantic });
  // The facts compose-result.js reads (accords come from the listed notes, as elsewhere on the site)
  const factsOf = new Map(catalog.items.map(it => [it.id, { accords: accordsFor(it.perfume.notes || []), notes: it.perfume.notes || [] }]));

  function options(kind, analysis, opts) {
    const lens = getLens(kind, opts.lens);
    const conf = analysis.profile?.confidence || {};
    const lensLimited = !!lens.needs && !((conf[lens.needs] ?? 0) > .15);
    const appMult = {};
    for (const m of [lensLimited ? {} : lens.weights, opts.tuning || {}]) for (const [k, v] of Object.entries(m)) appMult[k] = (appMult[k] ?? 1) * v;
    const roles = (lens.secondary || ["emotional", "atmospheric"]).map(f => FACET_ROLE[f]).filter(Boolean);
    return { lens, lensLimited, appMult, multipliers: renameKeys(appMult, TO_ENGINE), roles };
  }

  function toApp(kind, analysis, target, result, o) {
    // Without named smells the olfactory signal comes from textures (smoky, green...),
    // so the visitor-facing wording counts it as texture, not "the smells you named"
    const named = Object.values(analysis.profile?.notes || {}).some(w => w >= .8); // the site's threshold for "you named"
    const ew = result.weights;
    const fold = (s, w) => {
      const out = { ...renameKeys(s, TO_APP), narrative: s.narrative ?? null };
      if (!named && s.olfactory != null) {
        const wt = w.textural || 0, wo = w.olfactory || 0;
        out.textures = s.textural == null ? s.olfactory : wt + wo ? (wt * s.textural + wo * s.olfactory) / (wt + wo) : s.textural;
        delete out.notes;
      }
      return out;
    };
    const weights = renameKeys(ew, TO_APP);
    // The story group has no older scent-scales name, but it still carries weight (on-device memory readings)
    if (ew.narrative) weights.narrative = ew.narrative;
    if (!named) { weights.textures = (weights.textures || 0) + (weights.notes || 0); delete weights.notes; }
    const sims = s => fold(s, ew);
    return {
      ...result,
      lens: o.lens.id, lensLimited: o.lensLimited, multipliers: o.appMult,
      weights,
      engineWeights: result.weights,
      candidates: result.candidates.map(c => ({ ...c, engineSims: c.sims, sims: sims(c.sims) })),
      picks: result.picks.map(p => {
        const it = catalog.byId.get(p.id);
        const rawHits = contradictionPenalty(target, it.profile).hits;
        return {
          ...p,
          engineSims: p.sims, sims: sims(p.sims),
          profile: { ...p.profile, facts: factsOf.get(p.id) },
          notes: [...positiveNotes(analysis, it), ...rawHits.map(h => misfitNote(h, target, it.profile))],
        };
      }),
    };
  }

  return {
    catalog,
    facts: catalog.facts,
    // Synchronous, numeric only
    recommend(kind, analysis, opts = {}) {
      const o = options(kind, analysis, opts);
      const target = fromAnalysis(catalog.vocab, kind, analysis);
      const result = recommend(target, catalog, { multipliers: o.multipliers, roles: o.roles });
      return toApp(kind, analysis, target, result, o);
    },
    // With the contextual reranker when one is configured; falls back to numeric
    async recommendAsync(kind, analysis, opts = {}) {
      const o = options(kind, analysis, opts);
      const target = fromAnalysis(catalog.vocab, kind, analysis);
      const result = await recommendWithRerank(target, catalog, { reranker, inputText: analysis.input, multipliers: o.multipliers, roles: o.roles });
      return toApp(kind, analysis, target, result, o);
    },
  };
}
