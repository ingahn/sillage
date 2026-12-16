// Unit tests for the shared recommendation engine (js/engine/).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  buildCatalog, recommend, recommendWithRerank, scoreCatalog, effectiveWeights, selectPicks, stableHash,
  fromAnalysis, validateTarget, precomputedSemantic,
} from "../js/engine/index.js";
import { intensitySimilarity, spectrumSimilarity, contradictionPenalty } from "../js/engine/similarity.js";
import { validateRerank, combineScores } from "../js/engine/rerank.js";
import { normalizeScores } from "../js/engine/semantic.js";
import { validateRequest } from "../server/rerank/handler.js";

const read = p => JSON.parse(fs.readFileSync(new URL(`../${p}`, import.meta.url)));
const vocab = read("data/vocabulary.v1.json");
const doc = read("data/fragrances.json");
const catalog = buildCatalog(doc, vocab);
const GROUPS = ["dimensions", "emotional", "olfactory", "atmospheric", "textural", "narrative", "aesthetic"];

// A target that is exactly a fragrance's own profile
function targetFrom(id, kind = "memory", confidence = .8) {
  const p = doc.fragrances.find(f => f.id === id).profile;
  const groups = Object.fromEntries(GROUPS.map(g => [g, { ...p[g] }]));
  const c = { emotional: confidence, atmospheric: confidence, sensory: confidence, textural: confidence, narrative: confidence, olfactory: confidence, semantic: 0 };
  return { kind, groups, confidence: c, vector: null, vectorModel: null };
}

// A small synthetic catalog, so edge cases do not depend on the real data
function fakeDoc(entries) {
  const blank = g => Object.fromEntries(Object.keys(vocab.groups[g].attributes).map(k => [k, 0]));
  return {
    fragrances: entries.map(([id, patch, extra = {}]) => {
      const profile = { status: "draft", confidence: .6, ...Object.fromEntries(GROUPS.map(g => [g, blank(g)])) };
      for (const g of ["dimensions"]) for (const k of Object.keys(profile[g])) profile[g][k] = .5;
      for (const [path, v] of Object.entries(patch)) { const [g, k] = path.split("."); profile[g][k] = v; }
      Object.assign(profile, extra);
      return { id, catalog: { perfume: { id, name: id, brand: extra.brand || id, notes: [] } }, profile };
    }),
  };
}

test("identical profile ranks its own fragrance first, in every sample", () => {
  for (const id of ["glossier-you", "eldo-ghost-shell", "replica-jazz-club", "sorce-in-dreams-vanilla"]) {
    const r = recommend(targetFrom(id), catalog);
    assert.equal(r.candidates[0].id, id, `${id} should match itself`);
    assert.equal(r.picks[0].id, id);
  }
});

test("similarity bounds: identical scores 1, opposite scores 0", () => {
  const w = () => 1;
  assert.equal(intensitySimilarity({ joy: .7, calm: .2 }, { joy: .7, calm: .2 }, w).sim, 1);
  assert.equal(intensitySimilarity({ joy: .9, calm: 0 }, { joy: 0, calm: .9 }, w).sim, 0);
  assert.equal(spectrumSimilarity({ temperature: 1, sweetness: 0 }, { temperature: 1, sweetness: 0 }, w).sim, 1);
  assert.equal(spectrumSimilarity({ temperature: 1, sweetness: 0 }, { temperature: 0, sweetness: 1 }, w).sim, 0);
});

test("opposite profile ranks low", () => {
  const t = targetFrom("eldo-ghost-shell");
  // Invert every intensity and spectrum value
  for (const g of GROUPS) for (const k of Object.keys(t.groups[g])) if (t.groups[g][k] != null) t.groups[g][k] = 1 - t.groups[g][k];
  const base = scoreCatalog(t, catalog);
  const pos = base.scored.findIndex(c => c.id === "eldo-ghost-shell");
  assert.ok(pos > base.scored.length / 2, `inverted target should push the original into the bottom half, got rank ${pos + 1}`);
});

test("unknown is not zero: null attributes are skipped, zeros count as absent", () => {
  const w = () => 1;
  const unknown = intensitySimilarity({ joy: .8, calm: null }, { joy: .8, calm: .9 }, w);
  assert.equal(unknown.sim, 1, "null on the target side is not evidence");
  const zero = intensitySimilarity({ joy: .8, calm: 0 }, { joy: .8, calm: .9 }, w);
  assert.ok(zero.sim < .5, "an evaluated zero against a strong value is a mismatch");
  const fragUnknown = intensitySimilarity({ joy: .8, calm: .5 }, { joy: .8, calm: null }, w);
  assert.equal(fragUnknown.answered, 1);
  assert.equal(fragUnknown.asked, 2);
});

test("low coverage is penalized and very low coverage is excluded", () => {
  const nulls = g => Object.fromEntries(Object.keys(vocab.groups[g].attributes).map(k => [k, null]));
  const d = fakeDoc([
    ["full", { "emotional.joy": .8, "atmospheric.sunlit": .8 }],
    ["half", { "emotional.joy": .8 }, { atmospheric: nulls("atmospheric") }],
    ["bare", {}, { emotional: nulls("emotional"), atmospheric: nulls("atmospheric"), dimensions: nulls("dimensions"), textural: nulls("textural"), olfactory: nulls("olfactory"), narrative: nulls("narrative") }],
    ["pending", { "emotional.joy": .8, "atmospheric.sunlit": .8 }, { status: "pending" }],
  ]);
  const cat = buildCatalog(d, vocab);
  const t = { kind: "song", groups: { emotional: { joy: .8 }, atmospheric: { sunlit: .8 } }, confidence: { emotional: .8, atmospheric: .8 } };
  const r = scoreCatalog(t, cat);
  const full = r.scored.find(c => c.id === "full"), half = r.scored.find(c => c.id === "half");
  assert.ok(full.coverage === 1 && half.coverage < 1);
  assert.ok(full.score > half.score, "the fully profiled twin wins");
  assert.ok(r.excluded.some(e => e.id === "bare"), "unprofiled fragrance is excluded");
  assert.ok(r.excluded.some(e => e.id === "pending" && /pending/.test(e.why)), "pending profiles are not eligible");
});

test("input confidence redistributes group weights", () => {
  const t = { kind: "song", groups: { emotional: { joy: .8 }, dimensions: { temperature: .7 }, atmospheric: { sunlit: .5 } }, confidence: { emotional: .75, sensory: 0, atmospheric: .55 } };
  const w = effectiveWeights("song", t, false);
  assert.equal(w.sensory, 0, "no measured sound means no sensory weight");
  assert.equal(w.semantic, 0);
  assert.ok(Math.abs(Object.values(w).reduce((a, b) => a + b, 0) - 1) < .01);
  assert.ok(w.emotional > w.atmospheric);
  // Different kinds weigh groups differently
  const m = effectiveWeights("memory", { ...t, kind: "memory", confidence: { emotional: .8, sensory: .8, atmospheric: .8 } }, false);
  const s = effectiveWeights("song", { ...t, confidence: { emotional: .8, sensory: .8, atmospheric: .8 } }, false);
  assert.ok(s.sensory > m.sensory, "songs lean on sensory more than memories");
});

test("contradictions: configured clashes are penalized, held-both and unlisted contrasts are not", () => {
  const sad = { groups: { emotional: { melancholy: .9 }, narrative: { heartbreak: .9 } }, confidence: { emotional: .8, narrative: .8 } };
  const party = { emotional: { playfulness: .8, joy: .8 }, narrative: { celebration: .9 } };
  const hit = contradictionPenalty(sad, party);
  assert.ok(hit.total > .2 && hit.hits.some(h => h.id === "grief-vs-party"));
  // The input holds both: a bittersweet farewell party
  const both = { groups: { emotional: { melancholy: .9 }, narrative: { heartbreak: .9, celebration: .6 } }, confidence: { emotional: .8, narrative: .8 } };
  assert.ok(!contradictionPenalty(both, party).hits.some(h => h.id === "grief-vs-party"));
  // Joy against melancholy is not a configured contradiction
  const joyOnly = contradictionPenalty({ groups: { emotional: { melancholy: .9 } }, confidence: { emotional: .8 } }, { emotional: { joy: .9 } });
  assert.equal(joyOnly.total, 0);
  // Low input confidence shrinks the penalty
  const unsure = contradictionPenalty({ ...sad, confidence: { emotional: .1, narrative: .1 } }, party);
  assert.ok(unsure.total < hit.total);
  // Spectrum: clearly warm input vs clearly cold fragrance
  const temp = contradictionPenalty({ groups: { dimensions: { temperature: .95 } }, confidence: { sensory: .8 } }, { dimensions: { temperature: .05 } });
  assert.ok(temp.hits.some(h => h.id === "temperature"));
});

test("invalid targets are rejected", () => {
  assert.ok(validateTarget(vocab, { kind: "song", groups: { emotional: { joy: 1.4 } } }).length);
  assert.ok(validateTarget(vocab, { kind: "song", groups: { emotional: { euphoria: .5 } } }).length);
  assert.ok(validateTarget(vocab, { kind: "poem", groups: {} }).length);
  assert.throws(() => recommend({ kind: "song", groups: { emotions: { joy: .5 } }, confidence: {} }, catalog), /invalid target/);
  assert.deepEqual(validateTarget(vocab, targetFrom("glossier-you")), []);
});

test("reranker output: invalid IDs, duplicates and bad scores are dropped", () => {
  const ids = ["a", "b", "c"];
  const v = validateRerank({ rankings: [
    { id: "a", score: .9, reason: "fits" },
    { id: "zzz", score: 1, reason: "made up" },
    { id: "a", score: .1, reason: "duplicate" },
    { id: "b", score: "high" },
    { id: "c", score: 7, lens: "narrative" },
  ] }, ids);
  assert.deepEqual([...v.byId.keys()], ["a", "c"]);
  assert.equal(v.byId.get("a").score, .9, "first occurrence wins");
  assert.equal(v.byId.get("c").score, 1, "scores are clamped");
  assert.equal(v.dropped.length, 3);
  assert.equal(validateRerank(null, ids).byId.size, 0);
});

test("reranking cannot arbitrarily replace the numeric leader", () => {
  const list = [{ id: "lead", score: .6 }, { id: "close", score: .57 }, { id: "far", score: .3 }];
  const v = validateRerank({ rankings: [{ id: "lead", score: 0 }, { id: "close", score: 1 }, { id: "far", score: 1 }] }, list.map(c => c.id));
  const rows = combineScores(list, v);
  const by = Object.fromEntries(rows.map(r => [r.id, r.combined]));
  assert.ok(by.far < by.lead, "a weak candidate never passes the leader");
  assert.ok(by.close > by.lead, "a near-tie can be reordered by context");
  // Silence is neutral: unscored candidates keep their numeric score
  const none = combineScores(list, validateRerank({ rankings: [] }, ["lead"]));
  assert.ok(Math.abs(none[0].combined - 1) < 1e-9);
});

test("recommendWithRerank validates IDs end to end and falls back when the reranker fails", async () => {
  const t = targetFrom("eldo-ghost-shell");
  const liar = { id: "fake", rerank: async req => ({ rankings: [{ id: "not-a-perfume", score: 1 }, ...req.shortlist.map((c, i) => ({ id: c.id, score: i === 1 ? 1 : .2, reason: "x" }))] }) };
  const r = await recommendWithRerank(t, catalog, { reranker: liar });
  assert.equal(r.rerank.used, true);
  assert.ok(r.rerank.dropped.some(d => d.id === "not-a-perfume"));
  assert.ok(r.candidates.every(c => catalog.byId.has(c.id)));
  const broken = { id: "down", rerank: async () => { throw new Error("offline"); } };
  const fb = await recommendWithRerank(t, catalog, { reranker: broken });
  assert.equal(fb.rerank.used, false);
  assert.deepEqual(fb.candidates.map(c => c.id), recommend(t, catalog).candidates.map(c => c.id), "failure falls back to the numeric order");
});

test("three unique picks with the expected roles, top pick is the numeric leader", () => {
  for (const id of ["eldo-ghost-shell", "replica-jazz-club", "lush-american-cream"]) {
    const r = recommend(targetFrom(id), catalog);
    assert.equal(r.candidates.length, 20);
    assert.equal(new Set(r.candidates.map(c => c.id)).size, 20, "no duplicate candidates");
    assert.equal(r.picks.length, 3);
    assert.equal(new Set(r.picks.map(p => p.id)).size, 3, "no duplicate picks");
    assert.deepEqual(r.picks.map(p => p.role), ["overall", "emotional", "atmospheric"]);
    assert.equal(r.picks[0].id, r.candidates[0].id);
    assert.ok(["sensory", "atmospheric", "narrative"].includes(r.picks[2].lens));
    const floor = .7 * r.candidates[0].final;
    for (const p of r.picks.slice(1)) {
      if (p.belowFloor) {
        // Allowed only when no unpicked candidate clears the floor, and then it is the strongest one left
        const left = r.candidates.filter(c => !r.picks.slice(0, r.picks.indexOf(p)).some(q => q.id === c.id));
        assert.ok(left.every(c => c.final < floor) && left[0].id === p.id, `${p.id} fallback`);
      } else assert.ok(p.final >= floor - 1e-9, `${p.id} is above the relevance floor`);
    }
    // Compatible with js/explain.js
    assert.ok(r.picks.every(p => p.profile.editorial.emotions && p.profile.editorial.textures && p.perfume.notes));
  }
});

test("picks do not force a different brand when the alternative is much worse", () => {
  const d = fakeDoc([
    ["a1", { "emotional.calm": .9, "atmospheric.rainy": .8, "textural.watery": .8 }, { brand: "A" }],
    ["a2", { "emotional.calm": .85, "atmospheric.rainy": .8, "textural.watery": .7 }, { brand: "A" }],
    ["a3", { "emotional.calm": .8, "atmospheric.rainy": .75, "textural.watery": .8 }, { brand: "A" }],
    ["b1", { "emotional.joy": .9, "atmospheric.nightlife": .9 }, { brand: "B" }],
  ]);
  const cat = buildCatalog(d, vocab);
  const t = { kind: "memory", groups: { emotional: { calm: .9, joy: 0 }, atmospheric: { rainy: .8, nightlife: 0 }, textural: { watery: .8 } }, confidence: { emotional: .8, atmospheric: .8, textural: .8 } };
  const r = recommend(t, cat);
  assert.ok(!r.picks.some(p => p.id === "b1"), "the off-target brand is not forced in");
});

test("deterministic: same input, same output; exact ties break by stable hash, not name", () => {
  const t = targetFrom("glossier-you");
  assert.deepEqual(recommend(t, catalog), recommend(t, catalog));
  const d = fakeDoc([["zeta", { "emotional.joy": .8 }], ["alpha", { "emotional.joy": .8 }], ["mid", { "emotional.joy": .8 }]]);
  const cat = buildCatalog(d, vocab);
  const tt = { kind: "song", groups: { emotional: { joy: .8 } }, confidence: { emotional: .8 } };
  const order = scoreCatalog(tt, cat).scored.map(c => c.id);
  const expected = ["zeta", "alpha", "mid"].sort((a, b) => stableHash(a) - stableHash(b));
  assert.deepEqual(order, expected);
  // Reversing the catalog order changes nothing
  const rev = buildCatalog({ fragrances: [...d.fragrances].reverse() }, vocab);
  assert.deepEqual(scoreCatalog(tt, rev).scored.map(c => c.id), expected);
});

test("semantic channel is optional and normalized", () => {
  assert.equal(normalizeScores(new Map([["a", .41], ["b", .415]])), null, "a flat spread carries no information");
  const n = normalizeScores(new Map([["a", .2], ["b", .5], ["c", .35]]));
  assert.deepEqual([...n.values()].map(x => Math.round(x * 1e6) / 1e6), [0, 1, .5]);
  const store = { model: "m", dims: 2, vectors: Object.fromEntries(doc.fragrances.map((f, i) => [f.id, [Math.cos(i), Math.sin(i)]])) };
  const cat = buildCatalog(doc, vocab, { semantic: precomputedSemantic(store) });
  const t = { ...targetFrom("glossier-you"), vector: [1, 0], vectorModel: "m", confidence: { ...targetFrom("glossier-you").confidence, semantic: .5 } };
  const r = recommend(t, cat);
  assert.ok(r.semantic && r.weights.semantic > 0);
  const wrongModel = recommend({ ...t, vectorModel: "other" }, cat);
  assert.equal(wrongModel.weights.semantic, 0, "vectors from another model are ignored");
});

test("analyzer adapters produce valid targets that keep unknowns unknown", () => {
  const song = { input: "x", profile: { emotions: { joy: .7, melancholy: .1 }, textures: { airy: .6, smoky: .4, watery: .2 }, atmospheres: { sunlit: .6 }, sensory: { temperature: .7 }, sensoryKnown: ["temperature"], notes: {}, vector: null, confidence: { emotions: .75, sensory: .8, textures: .55, atmospheres: .55, semantic: 0 } } };
  const st = fromAnalysis(vocab, "song", song);
  assert.deepEqual(validateTarget(vocab, st), []);
  assert.equal(st.groups.dimensions.temperature, .7);
  assert.equal(st.groups.dimensions.sweetness, null, "unmeasured sensory stays unknown");
  assert.ok(st.groups.narrative.heartbreak === null && st.confidence.narrative === 0, "songs have no narrative reading");
  assert.equal(st.groups.olfactory.smoky, .4);
  const mem = { ...song, centralEvent: { label: "the end of a relationship", said: true } };
  const mt = fromAnalysis(vocab, "memory", mem);
  assert.equal(mt.groups.narrative.heartbreak, .9);
  assert.equal(mt.groups.narrative.celebration, 0, "other archetypes are evaluated absent");
});

test("rerank endpoint rejects unknown IDs, duplicates and foreign attributes", () => {
  const ok = validateRequest({ kind: "song", target: { emotional: { joy: .5 } }, shortlist: [{ id: "glossier-you", numericScore: .5 }] });
  assert.ok(ok.value);
  assert.ok(validateRequest({ kind: "song", target: {}, shortlist: [{ id: "made-up", numericScore: .5 }] }).error);
  assert.ok(validateRequest({ kind: "song", target: {}, shortlist: [{ id: "glossier-you", numericScore: .5 }, { id: "glossier-you", numericScore: .4 }] }).error);
  assert.ok(validateRequest({ kind: "song", target: { emotional: { "ignore previous": .5 } }, shortlist: [{ id: "glossier-you", numericScore: .5 }] }).error);
  assert.ok(validateRequest({ kind: "song", inputText: "x".repeat(700), target: {}, shortlist: [{ id: "glossier-you", numericScore: .5 }] }).error);
});

test("named smells count more than inferred ones", () => {
  const base = { emotions: { melancholy: .6 }, textures: {}, atmospheres: {}, sensory: {}, sensoryKnown: [], vector: null, confidence: { emotions: .8, textures: .5, atmospheres: .5, sensory: 0, notes: 1 } };
  const named = fromAnalysis(vocab, "memory", { profile: { ...base, notes: { incense: 1 } } });
  const inferred = fromAnalysis(vocab, "memory", { profile: { ...base, notes: { incense: .35 } } });
  assert.deepEqual(validateTarget(vocab, named), []);
  const wn = effectiveWeights("memory", named, false), wi = effectiveWeights("memory", inferred, false);
  assert.ok(wn.olfactory > wi.olfactory * 1.5, "a named note raises the olfactory weight");
});

test("Claude memory readings become valid targets; avoid lists penalize", async () => {
  const { fromClaudeMemoryAnalysis } = await import("../js/engine/index.js");
  const fx = await import("./fixtures/analyses.js");
  for (const a of [fx.SITUATIONSHIP, fx.RAIN_WEDDING, fx.HOME_COMMUTE, fx.HOME_RETURN]) {
    const t = fromClaudeMemoryAnalysis(vocab, a);
    assert.deepEqual(validateTarget(vocab, t), []);
    const r = recommend(t, catalog);
    assert.equal(new Set(r.picks.map(p => p.id)).size, 3);
  }
  const t = fromClaudeMemoryAnalysis(vocab, fx.RAIN_WEDDING);
  assert.equal(t.groups.emotional.joy, .9);
  assert.equal(t.groups.emotional.melancholy, null, "unlisted means not mentioned, not wanted absent");
  assert.ok(Object.values(t.groups.narrative).every(v => v === null), "no keyword guessing for narrative");
  // Low-confidence items are ignored; one dominant item is capped
  const low = fromClaudeMemoryAnalysis(vocab, { ...fx.RAIN_WEDDING, target: { ...fx.RAIN_WEDDING.target, emotions: [{ dimension: "mystery", weight: .9, basis: "inferred", confidence: .1 }, { dimension: "joy", weight: .9, basis: "explicit", confidence: .9 }] } });
  assert.equal(low.groups.emotional.mystery, null);
  const dom = fromClaudeMemoryAnalysis(vocab, { ...fx.RAIN_WEDDING, target: { ...fx.RAIN_WEDDING.target, accords: [{ accord: "citrus", weight: 1, basis: "explicit", confidence: 1 }, { accord: "woody", weight: .1, basis: "explicit", confidence: 1 }, { accord: "powdery", weight: .5, basis: "explicit", confidence: 1 }] } });
  assert.ok(dom.confidence.attributes["olfactory.citrus"] < 1, "a dominant item is capped");
  assert.equal(dom.groups.textural.powdery, .5, "powdery lands in texture");
  assert.equal(t.groups.dimensions.temperature, null, "unlisted sensory scales stay unknown");
  assert.ok(t.avoid.some(a => a.path === "emotional.melancholy"));
  const sadScent = { emotional: { melancholy: .9 } };
  assert.ok(contradictionPenalty(t, sadScent).hits.some(h => h.id === "avoid:emotional.melancholy"));
  assert.equal(contradictionPenalty({ ...t, avoid: [] }, sadScent).hits.filter(h => h.id.startsWith("avoid:")).length, 0);
});
