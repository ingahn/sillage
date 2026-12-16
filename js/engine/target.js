// The structured target profile the engine compares against every fragrance.
// It speaks the fragrance vocabulary (data/vocabulary.v1.json): values 0 to 1,
// 0 = evaluated and absent, null = unknown. Confidence is 0 to 1 per group,
// with optional per-attribute overrides.
//
// { kind: "song" | "memory",
//   groups: { emotional: {joy: .6, ...}, dimensions: {...}, ... },
//   confidence: { emotional: .75, ..., semantic: .3, attributes: { "dimensions.wetness": .4 } },
//   vector: number[] | null, vectorModel: string | null,
//   source: { ... free-form, for debugging } }

import { accordsFor } from "../scent-scales.js";

export const TARGET_GROUPS = ["dimensions", "emotional", "olfactory", "atmospheric", "textural", "narrative", "aesthetic"];

// scent-scales TEXTURES that live in other vocabulary groups
const TEXTURE_HOME = { airy: ["dimensions", "airiness"], smoky: ["olfactory", "smoky"], resinous: ["olfactory", "resinous"], gourmand: ["olfactory", "gourmand"], green: ["olfactory", "green"], earthy: ["olfactory", "earthy"] };

// Accords from js/scent-scales.js mapped onto olfactory families
const ACCORD_FAMILY = {
  "citrus": "citrus", "white floral": "white-floral", "rose": "rose", "soft floral": "floral", "aquatic floral": "floral",
  "powdery": null, "aromatic": "aromatic", "green": "green", "tea": "aromatic", "green fig": "green", "conifer": "woody",
  "earthy": "earthy", "woody": "woody", "oud": "woody", "resinous": "resinous", "leather": "leather", "tobacco": "smoky",
  "amber": "amber", "musk": "musky", "vanilla": "vanilla", "gourmand": "gourmand", "coffee": "gourmand", "chocolate": "gourmand",
  "milky": "gourmand", "coconut": "gourmand", "nutty": "gourmand", "fruity": "fruity", "dark fruit": "fruity", "boozy": "boozy",
  "spicy": "spicy", "aquatic": "aquatic",
};

// Memory analyzer events mapped onto narrative archetypes (strength 0 to 1)
const EVENT_NARRATIVE = {
  "the end of a relationship": { heartbreak: .9, farewell: .5 },
  "a loss": { farewell: .9, heartbreak: .5 },
  "falling for someone": { "first-love": .9, seduction: .4 },
  "a wedding": { celebration: .8, ritual: .6 },
  "a big win": { celebration: .8, "coming-of-age": .4 },
  "leaving": { farewell: .7, escape: .6, reinvention: .3 },
  "a homecoming": { homecoming: .9, sanctuary: .4 },
  "a celebration": { celebration: .9 },
  "childhood": { childhood: .9, daydream: .3 },
  "a trip": { escape: .7, adventure: .7 },
  "being unwell": { sanctuary: .7 },
};

const r3 = x => Math.round(x * 1000) / 1000;
const num = x => (typeof x === "number" && Number.isFinite(x) ? x : null);

function emptyGroups(vocab) {
  return Object.fromEntries(TARGET_GROUPS.map(g => [g, Object.fromEntries(Object.keys(vocab.groups[g].attributes).map(k => [k, null]))]));
}

// Shared part of both adapters: scent-scales profile -> vocabulary groups
function fromScentScales(vocab, kind, analysis) {
  const p = analysis.profile || {};
  const c = p.confidence || {};
  const groups = emptyGroups(vocab);
  const attributes = {};

  for (const [k, v] of Object.entries(p.emotions || {})) if (k in groups.emotional) groups.emotional[k] = num(v);
  for (const [k, v] of Object.entries(p.atmospheres || {})) if (k in groups.atmospheric) groups.atmospheric[k] = num(v);

  // Sensory: only measured or stated scales are known; the rest stay null
  const known = new Set(p.sensoryKnown || Object.keys(p.sensory || {}));
  for (const [k, v] of Object.entries(p.sensory || {})) {
    if (k in groups.dimensions && known.has(k)) groups.dimensions[k] = num(v);
  }

  // Textures: most are textural, a few belong elsewhere in the vocabulary
  const textures = p.textures || {};
  const textureEvaluated = Object.keys(textures).length > 0;
  if (textureEvaluated) for (const k of Object.keys(groups.textural)) groups.textural[k] = num(textures[k]) ?? 0;
  for (const [k, [g, a]] of Object.entries(TEXTURE_HOME)) {
    const v = num(textures[k]);
    if (v == null) continue;
    // airiness is a spectrum: only a clearly airy texture says where on it the input sits
    if (g === "dimensions") { if (v >= .3) groups[g][a] = Math.max(groups[g][a] ?? 0, .5 + v / 2); continue; }
    groups[g][a] = Math.max(groups[g][a] ?? 0, v);
  }
  // sparkling and silky are not on the analyzers' scales: unknown, not absent
  groups.textural.sparkling = null; groups.textural.silky = null;

  // Notes the person named become olfactory families, at the analyzer's weight
  const notes = p.notes || {};
  for (const [note, w] of Object.entries(notes)) {
    for (const acc of accordsFor([note])) {
      const fam = ACCORD_FAMILY[acc];
      if (fam) groups.olfactory[fam] = Math.max(groups.olfactory[fam] ?? 0, num(w) ?? .8);
    }
  }
  const noteConfidence = Object.keys(notes).length ? (c.notes ?? 1) : 0;

  const confidence = {
    emotional: c.emotions ?? 0,
    atmospheric: c.atmospheres ?? 0,
    sensory: c.sensory ?? 0,
    textural: c.textures ?? 0,
    olfactory: noteConfidence,
    narrative: 0,
    semantic: c.semantic ?? 0,
    attributes,
  };
  // Families inferred from textures (smoky, green...) are softer than named notes
  for (const [k, [g, a]] of Object.entries(TEXTURE_HOME)) {
    if (g === "olfactory" && num(textures[k]) != null && !noteConfidence) attributes[`olfactory.${a}`] = c.textures ?? 0;
  }
  if (!noteConfidence) {
    // Without named notes the olfactory group is only the texture-derived families
    const anyOlf = Object.values(groups.olfactory).some(v => v != null);
    confidence.olfactory = anyOlf ? (c.textures ?? 0) * .6 : 0;
  }

  return {
    kind, groups, confidence,
    vector: Array.isArray(p.vector) ? p.vector : null,
    vectorModel: Array.isArray(p.vector) ? (analysis.vectorModel || "Xenova/all-MiniLM-L6-v2") : null,
    source: { input: analysis.input ?? null },
  };
}

export function fromSongAnalysis(vocab, analysis) {
  const t = fromScentScales(vocab, "song", analysis);
  // A song has no story the analyzer can read: narrative stays unknown
  return t;
}

export function fromMemoryAnalysis(vocab, analysis) {
  const t = fromScentScales(vocab, "memory", analysis);
  const ev = analysis.centralEvent;
  const story = ev && EVENT_NARRATIVE[ev.label];
  if (story) {
    for (const k of Object.keys(t.groups.narrative)) t.groups.narrative[k] = story[k] ?? 0;
    t.confidence.narrative = ev.said ? .8 : .55;
  }
  return t;
}

export function fromAnalysis(vocab, kind, analysis) {
  return kind === "memory" ? fromMemoryAnalysis(vocab, analysis) : fromSongAnalysis(vocab, analysis);
}

// Returns a list of problems; empty means the target is safe to score.
export function validateTarget(vocab, target) {
  const errors = [];
  if (!target || typeof target !== "object") return ["target is not an object"];
  if (!["song", "memory"].includes(target.kind)) errors.push(`kind must be "song" or "memory", got ${JSON.stringify(target.kind)}`);
  if (!target.groups || typeof target.groups !== "object") return [...errors, "groups missing"];
  for (const [g, attrs] of Object.entries(target.groups)) {
    const def = vocab.groups[g];
    if (!def) { errors.push(`unknown group "${g}"`); continue; }
    for (const [k, v] of Object.entries(attrs || {})) {
      if (!(k in def.attributes)) errors.push(`unknown attribute "${g}.${k}"`);
      else if (v !== null && (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1)) errors.push(`${g}.${k} must be 0 to 1 or null, got ${JSON.stringify(v)}`);
    }
  }
  for (const [k, v] of Object.entries(target.confidence || {})) {
    if (k === "attributes") {
      for (const [a, c] of Object.entries(v || {})) if (typeof c !== "number" || c < 0 || c > 1) errors.push(`confidence.attributes.${a} must be 0 to 1`);
    } else if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1) errors.push(`confidence.${k} must be 0 to 1, got ${JSON.stringify(v)}`);
  }
  if (target.vector != null && (!Array.isArray(target.vector) || target.vector.some(x => typeof x !== "number"))) errors.push("vector must be an array of numbers");
  return errors;
}

// A compact, readable copy of the target (nulls dropped) for logs and the reranker
export function summarizeTarget(target, min = .15) {
  const out = {};
  for (const [g, attrs] of Object.entries(target.groups)) {
    const kept = Object.entries(attrs).filter(([, v]) => v != null && v >= min).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, r3(v)]);
    if (kept.length) out[g] = Object.fromEntries(kept);
  }
  return out;
}
