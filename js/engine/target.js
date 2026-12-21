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
import { NAMED_NOTES } from "./config.js";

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

// Accords narrower than their family. Avoiding one (say oud) must not count against every
// perfume in the family (every woody scent): it counts only against perfumes the family
// clearly dominates. Found in the live check of Dec 20, 2026, where "avoid oud" took 12
// points off a soft paper-and-musk scent.
const NARROW_ACCORDS = new Set(["oud", "conifer", "tea", "green fig", "tobacco", "coffee", "chocolate", "milky", "coconut", "nutty", "dark fruit", "soft floral", "aquatic floral"]);
const accordAvoid = (it, severity) => ({ path: `olfactory.${ACCORD_FAMILY[it.accord]}`, severity, label: it.reason, ...(NARROW_ACCORDS.has(it.accord) ? { direction: "high" } : {}) });

// Memory analyzer events mapped onto narrative archetypes (strength 0 to 1)
const EVENT_NARRATIVE = {
  "the end of a relationship": { heartbreak: .9, farewell: .5 },
  "a loss": { farewell: .9, heartbreak: .4, ritual: .3 },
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

  // Named smells raise the olfactory group's weight (see config NAMED_NOTES)
  const named = Object.values(notes).some(w => (num(w) ?? 0) >= NAMED_NOTES.namedThreshold);
  return {
    kind, groups, confidence,
    emphasis: named ? { olfactory: NAMED_NOTES.olfactoryBoost } : {},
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

// Claude memory reading (js/memory-analysis-schema.js) -> target profile.
// Listed items carry their own weight and confidence; inferred items count a little
// less than explicit ones, and items below MIN_ITEM_CONFIDENCE are ignored. Anything
// not listed stays unknown (null): the reading says what it wants absent through its
// "avoid" lists, which become input-specific penalties. No single item may carry more
// than max(25%, 1.5 / n) of its group. The schema has no narrative field, so the
// narrative group stays unknown rather than being guessed from keywords.
export const MIN_ITEM_CONFIDENCE = .2;
const shareLimit = n => Math.max(.25, 1.5 / n);
const BASIS_DISCOUNT = { explicit: 1, inferred: .8 };

export function fromClaudeMemoryAnalysis(vocab, a) {
  const groups = emptyGroups(vocab);
  const attributes = {};
  const conf = {};
  const itemConf = it => r3(clamp01((it.confidence ?? .5) * (BASIS_DISCOUNT[it.basis] ?? .8)));
  const fill = (group, items, place) => {
    const kept = (items || []).filter(it => (it.confidence ?? 0) >= MIN_ITEM_CONFIDENCE && place(it)[0] && place(it)[1] in groups[place(it)[0]]);
    if (!kept.length) return;
    const acc = conf[group] ||= { w: 0, c: 0 };
    // Influence of each item = weight x confidence; cap any single share
    const total = kept.reduce((s, it) => s + clamp01(it.weight) * itemConf(it), 0) || 1;
    const cap = shareLimit(kept.length);
    for (const it of kept) {
      const [g, k] = place(it);
      const share = (clamp01(it.weight) * itemConf(it)) / total;
      const c = r3(itemConf(it) * (share > cap ? cap / share : 1));
      if (groups[g][k] == null || it.weight > groups[g][k]) { groups[g][k] = clamp01(it.weight); attributes[`${g}.${k}`] = c; }
      acc.w += it.weight; acc.c += it.weight * itemConf(it);
    }
  };
  const t = a.target || {};
  fill("emotional", t.emotions, it => ["emotional", it.dimension]);
  fill("atmospheric", t.atmospheres, it => ["atmospheric", it.dimension]);
  fill("textural", t.textures, it => TEXTURE_HOME[it.dimension] || ["textural", it.dimension]);
  fill("olfactory", (t.accords || []).filter(it => it.accord !== "powdery"), it => (ACCORD_FAMILY[it.accord] ? ["olfactory", ACCORD_FAMILY[it.accord]] : [null]));
  // Powdery is a texture in the fragrance vocabulary, not an olfactory family
  fill("textural", (t.accords || []).filter(it => it.accord === "powdery"), () => ["textural", "powdery"]);
  for (const s of t.sensory || []) {
    if (!(s.dimension in groups.dimensions) || (s.confidence ?? 0) < MIN_ITEM_CONFIDENCE) continue;
    groups.dimensions[s.dimension] = clamp01(s.value);
    attributes[`dimensions.${s.dimension}`] = itemConf(s);
    (conf.sensory ||= { w: 0, c: 0 }); conf.sensory.w += 1; conf.sensory.c += itemConf(s);
  }
  const mean = g => (conf[g] && conf[g].w ? r3(conf[g].c / conf[g].w) : 0);
  const avoid = [];
  const av = a.avoid || {};
  for (const it of av.emotions || []) avoid.push({ path: `emotional.${it.dimension}`, severity: it.severity, label: it.reason });
  for (const it of av.atmospheres || []) avoid.push({ path: `atmospheric.${it.dimension}`, severity: it.severity, label: it.reason });
  for (const it of av.textures || []) { const [g, k] = TEXTURE_HOME[it.dimension] || ["textural", it.dimension]; avoid.push({ path: `${g}.${k}`, severity: it.severity, label: it.reason }); }
  for (const it of av.accords || []) if (it.accord === "powdery") avoid.push({ path: "textural.powdery", severity: it.severity, label: it.reason });
  else if (ACCORD_FAMILY[it.accord]) avoid.push(accordAvoid(it, it.severity));
  for (const it of av.sensory || []) if (it.dimension in groups.dimensions) avoid.push({ path: `dimensions.${it.dimension}`, direction: it.direction, severity: it.severity, label: it.reason });

  const named = (t.accords || []).some(it => it.basis === "explicit" && it.weight >= NAMED_NOTES.namedThreshold);
  return {
    kind: "memory", groups,
    confidence: {
      emotional: mean("emotional"), atmospheric: mean("atmospheric"), textural: mean("textural"),
      olfactory: mean("olfactory"), sensory: mean("sensory"),
      narrative: 0,
      semantic: 0, attributes,
    },
    emphasis: named ? { olfactory: NAMED_NOTES.olfactoryBoost } : {},
    avoid,
    vector: null, vectorModel: null,
    source: { input: a.reading ?? null, engine: "claude-memory-analysis" },
  };
}
const clamp01 = x => Math.max(0, Math.min(1, Number(x) || 0));

// Claude song reading (js/song-interpretation-schema.js), optionally with the visitor's own
// association (a Claude memory reading of their words), -> one target profile.
// Two layers, never merged at the source: the song's canonical reading stays as it is,
// and the association only adds to this one match. Each layer is a weight on its items'
// confidence. By default the association supplements the song (0.6); under the
// "personal" lens it leads and the song recedes (0.5). Within a layer the same rules as a
// memory apply: items under MIN_ITEM_CONFIDENCE are ignored, no single item may carry more
// than max(25%, 1.5 / n) of its group, interpretations count less than documented facts,
// and anything not listed stays unknown. Where both layers set an attribute, its value is
// their confidence-weighted mean. Avoid lists from both layers become penalties.
const SONG_BASIS = { metadata: 1, editorial: .9, inferred: .75, explicit: 1 };
export const SONG_LAYER_WEIGHTS = {
  default: { song: 1, personal: .6 },
  personal: { song: .5, personal: 1 },
};

// The ten emotional poles of a song reading (js/song-interpretation-schema.js POLES) in
// vocabulary v1. A pole's value runs from 0 (the first word) to 1 (the second).
//   scale: a sensory dimension placed directly on the spectrum
//   low / high: attributes the song carries when it leans clearly to one side, as strongly
//   as it leans. Innocence, tension, intimacy and immediacy have no attribute of their own
//   in v1, so they are expressed through the rows below (immediacy adds nothing).
export const POLE_MAP = {
  "warmth-coolness": { scale: [["dimensions", "temperature", v => 1 - v]] },
  "softness-intensity": { scale: [["dimensions", "intensity", v => v]] },
  "airiness-density": { scale: [["dimensions", "airiness", v => 1 - v], ["dimensions", "density", v => v]] },
  "sweetness-bitterness": { scale: [["dimensions", "sweetness", v => 1 - v]] },
  "familiarity-mystery": { low: [["emotional", "comfort"]], high: [["emotional", "mystery"]] },
  "innocence-sensuality": { low: [["emotional", "playfulness"], ["narrative", "first-love"]], high: [["emotional", "sensuality"], ["narrative", "seduction"]] },
  "comfort-tension": { low: [["emotional", "comfort"], ["narrative", "sanctuary"]], high: [["emotional", "mystery"], ["narrative", "secret"]] },
  "brightness-melancholy": { scale: [["dimensions", "brightness", v => 1 - v]], low: [["emotional", "joy"]], high: [["emotional", "melancholy"]] },
  "intimacy-expansiveness": { low: [["emotional", "solitude"], ["atmospheric", "domestic"]] },
  "nostalgia-immediacy": { low: [["emotional", "nostalgia"]] },
};
// Poles count a little less than the reading's own target items, which name things directly
export const POLE_WEIGHT = .8;
// A side only counts once the song clearly leans that way
export const POLE_LEAN_MIN = .2;
const POLE_GROUP = { dimensions: "sensory", emotional: "emotional", narrative: "narrative", atmospheric: "atmospheric" };

function poleItems(poles, conf) {
  const out = [];
  for (const p of poles || []) {
    const map = POLE_MAP[p.pole];
    if (!map || (p.confidence ?? 0) < MIN_ITEM_CONFIDENCE) continue;
    const v = clamp01(p.value), c = conf(p) * POLE_WEIGHT;
    for (const [g, k, f] of map.scale || []) out.push({ group: POLE_GROUP[g], g, k, value: clamp01(f(v)), conf: c, weight: 1 });
    const lean = Math.abs(v - .5) * 2;
    if (lean < POLE_LEAN_MIN) continue;
    for (const [g, k] of (v < .5 ? map.low : map.high) || []) out.push({ group: POLE_GROUP[g], g, k, value: r3(lean), conf: c, weight: lean });
  }
  return out;
}

function readingItems(reading, layerWeight, basisDiscount) {
  const out = [];
  const t = reading.target || {};
  const itemConf = it => clamp01((it.confidence ?? .5) * (basisDiscount[it.basis] ?? .8));
  const push = (group, items, place) => {
    const kept = (items || []).filter(it => (it.confidence ?? 0) >= MIN_ITEM_CONFIDENCE && place(it)[0]);
    const total = kept.reduce((s, it) => s + clamp01(it.weight) * itemConf(it), 0) || 1;
    const cap = shareLimit(kept.length);
    for (const it of kept) {
      const [g, k] = place(it);
      const share = (clamp01(it.weight) * itemConf(it)) / total;
      out.push({ group, g, k, value: clamp01(it.weight), conf: itemConf(it) * (share > cap ? cap / share : 1) * layerWeight, weight: clamp01(it.weight) });
    }
  };
  push("emotional", t.emotions, it => ["emotional", it.dimension]);
  push("narrative", t.narratives, it => ["narrative", it.narrative]);
  push("atmospheric", t.atmospheres, it => ["atmospheric", it.dimension]);
  push("textural", t.textures, it => TEXTURE_HOME[it.dimension] || ["textural", it.dimension]);
  push("olfactory", (t.accords || []).filter(it => it.accord !== "powdery"), it => (ACCORD_FAMILY[it.accord] ? ["olfactory", ACCORD_FAMILY[it.accord]] : [null]));
  push("textural", (t.accords || []).filter(it => it.accord === "powdery"), () => ["textural", "powdery"]);
  for (const s of t.sensory || []) {
    if ((s.confidence ?? 0) < MIN_ITEM_CONFIDENCE) continue;
    out.push({ group: "sensory", g: "dimensions", k: s.dimension, value: clamp01(s.value), conf: itemConf(s) * layerWeight, weight: 1 });
  }
  out.push(...poleItems(reading.poles, p => itemConf(p) * layerWeight));
  const avoid = [];
  const av = reading.avoid || {};
  for (const it of av.emotions || []) avoid.push({ path: `emotional.${it.dimension}`, severity: it.severity * layerWeight, label: it.reason });
  for (const it of av.atmospheres || []) avoid.push({ path: `atmospheric.${it.dimension}`, severity: it.severity * layerWeight, label: it.reason });
  for (const it of av.textures || []) { const [g, k] = TEXTURE_HOME[it.dimension] || ["textural", it.dimension]; avoid.push({ path: `${g}.${k}`, severity: it.severity * layerWeight, label: it.reason }); }
  for (const it of av.accords || []) {
    if (it.accord === "powdery") avoid.push({ path: "textural.powdery", severity: it.severity * layerWeight, label: it.reason });
    else if (ACCORD_FAMILY[it.accord]) avoid.push(accordAvoid(it, it.severity * layerWeight));
  }
  for (const it of av.sensory || []) avoid.push({ path: `dimensions.${it.dimension}`, direction: it.direction, severity: it.severity * layerWeight, label: it.reason });
  return { items: out, avoid };
}

// song: a validated song reading with status "interpreted", or null.
// personal: a validated memory reading of the visitor's association with status "analyzed", or null.
export function fromClaudeSongReading(vocab, song, { personal = null, lens = "overall" } = {}) {
  const groups = emptyGroups(vocab);
  const lw = SONG_LAYER_WEIGHTS[lens === "personal" ? "personal" : "default"];
  const layers = [];
  if (song) layers.push(readingItems(song, personal ? lw.song : 1, SONG_BASIS));
  if (personal) layers.push(readingItems(personal, song ? lw.personal : 1, BASIS_DISCOUNT));
  const acc = new Map();
  const groupConf = {};
  for (const { items } of layers) {
    for (const it of items) {
      if (!(it.k in groups[it.g])) continue;
      const key = `${it.g}.${it.k}`;
      const a = acc.get(key) || { sum: 0, conf: 0, max: 0 };
      a.sum += it.value * it.conf; a.conf += it.conf; a.max = Math.max(a.max, it.conf);
      acc.set(key, a);
      const gc = groupConf[it.group] ||= { w: 0, c: 0 };
      gc.w += it.weight; gc.c += it.weight * it.conf;
    }
  }
  const attributes = {};
  for (const [key, a] of acc) {
    const [g, k] = key.split(".");
    groups[g][k] = r3(a.conf ? a.sum / a.conf : 0);
    attributes[key] = r3(Math.min(1, a.max));
  }
  const mean = g => (groupConf[g]?.w ? r3(groupConf[g].c / groupConf[g].w) : 0);
  const named = !!personal && (personal.target?.accords || []).some(it => it.basis === "explicit" && it.weight >= NAMED_NOTES.namedThreshold);
  return {
    kind: "song", groups,
    confidence: {
      emotional: mean("emotional"), atmospheric: mean("atmospheric"), textural: mean("textural"),
      olfactory: mean("olfactory"), sensory: mean("sensory"), narrative: mean("narrative"),
      semantic: 0, attributes,
    },
    emphasis: named ? { olfactory: NAMED_NOTES.olfactoryBoost } : {},
    avoid: layers.flatMap(l => l.avoid),
    vector: null, vectorModel: null,
    source: { input: song?.identity ?? personal?.reading ?? null, engine: "claude-song-reading", layers: { song: !!song, personal: !!personal } },
  };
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
  for (const [g, v] of Object.entries(target.emphasis || {})) if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 5) errors.push(`emphasis.${g} must be 0 to 5`);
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
