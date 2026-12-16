// Describe a memory matching: Claude's reading (hand-written fixtures stand in for
// Claude, tests/fixtures/analyses.js) scored by the shared engine against the
// fragrance database. The adapter's own rules (confidence floor, per-item cap,
// unlisted stays unknown) are covered in tests/engine.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createMemoryCatalog, matchMemory, rankMemory, lensMultipliers } from "../js/memory-match.js";
import { validateAnalysis } from "../js/memory-analysis-schema.js";
import { SITUATIONSHIP, RAIN_WEDDING, HOME_COMMUTE, HOME_RETURN, analysis } from "./fixtures/analyses.js";

const read = p => JSON.parse(fs.readFileSync(new URL(`../data/${p}`, import.meta.url), "utf8"));
const perfumesDoc = read("perfumes.json");
const catalog = createMemoryCatalog({ fragrancesDoc: read("fragrances.json"), vocab: read("vocabulary.v1.json"), perfumes: Array.isArray(perfumesDoc) ? perfumesDoc : perfumesDoc.perfumes });
const ALL = catalog.items.filter(i => i.status !== "pending");
const P = id => catalog.byId.get(id).profile;
const valid = a => { const r = validateAnalysis(structuredClone(a)); assert.ok(r.ok, r.errors?.join("; ")); return r.value; };
const top = (a, n = 5, lens = {}) => rankMemory(catalog, valid(a), { lens }).slice(0, n);
const mean = xs => xs.reduce((s, x) => s + x, 0) / xs.length;
const avg = (ids, f) => mean(ids.map(id => f(P(id))));
const catalogAvg = f => mean(ALL.map(i => f(i.profile)));

test("contextual understanding: the situationship bus ride lands on quiet, rainy, musky scents", () => {
  const ids = top(SITUATIONSHIP);
  for (const id of ids) {
    assert.ok(P(id).olfactory.gourmand < 0.3, `${id} is gourmand, which the memory avoids`);
    assert.ok(P(id).dimensions.sweetness < 0.6, `${id} is too sweet`);
  }
  assert.ok(avg(ids, p => p.emotional.melancholy) > catalogAvg(p => p.emotional.melancholy) + 0.2);
  assert.ok(avg(ids, p => p.atmospheric.rainy + p.atmospheric.urban) > catalogAvg(p => p.atmospheric.rainy + p.atmospheric.urban));
  assert.ok(ids.some(id => P(id).olfactory.musky >= 0.3 || P(id).olfactory.aquatic >= 0.3));
});

test("same keyword, different meaning: rain at a wedding versus rain after a breakup", () => {
  const sad = top(SITUATIONSHIP), happy = top(RAIN_WEDDING);
  assert.equal(sad.filter(id => happy.includes(id)).length, 0, "the two rain memories should not share picks");
  assert.ok(avg(happy, p => p.emotional.joy) > avg(sad, p => p.emotional.joy) + 0.2);
  assert.ok(avg(sad, p => p.emotional.melancholy) > avg(happy, p => p.emotional.melancholy) + 0.2);
});

test("same keyword, different meaning: home as a destination versus home as the heart of the memory", () => {
  const commute = top(HOME_COMMUTE), returnHome = top(HOME_RETURN);
  assert.equal(commute.filter(id => returnHome.includes(id)).length, 0);
  assert.ok(avg(returnHome, p => p.atmospheric.domestic) > avg(commute, p => p.atmospheric.domestic) + 0.1);
  assert.ok(avg(returnHome, p => p.emotional.comfort) > avg(commute, p => p.emotional.comfort));
});

test("negation: a contradicted characteristic pushes matching perfumes down", () => {
  const base = analysis({ target: { emotions: [{ dimension: "comfort", weight: 0.8, basis: "inferred", confidence: 0.7, reason: "" }], atmospheres: [{ dimension: "wintry", weight: 0.7, basis: "explicit", confidence: 0.9, reason: "" }] } });
  const withAvoid = analysis({ ...base, avoid: { accords: [{ accord: "vanilla", severity: 0.9, reason: "I couldn't stand the vanilla candles" }] } });
  const vanilla = ids => ids.filter(id => P(id).olfactory.vanilla >= 0.3).length;
  assert.ok(vanilla(top(base, 10)) > vanilla(top(withAvoid, 10)));
});

test("negation: a negated word contributes nothing; only the interpreted target counts", () => {
  // "We never made it to the beach": recorded as a negated detail, never as a target
  const target = { emotions: [{ dimension: "comfort", weight: 0.8, basis: "inferred", confidence: 0.7, reason: "" }], atmospheres: [{ dimension: "domestic", weight: 0.8, basis: "explicit", confidence: 0.9, reason: "" }] };
  const negated = analysis({ details: [{ phrase: "beach", role: "negated", interpretation: "They never got there.", basis: "explicit", confidence: 0.9 }], target });
  const without = analysis({ target });
  const literal = analysis({ target: { ...target, atmospheres: [...target.atmospheres, { dimension: "seaside", weight: 0.8, basis: "explicit", confidence: 0.9, reason: "" }] } });
  assert.deepEqual(top(negated, 8), top(without, 8), "the negated beach changes nothing");
  assert.ok(avg(top(literal, 8), p => p.atmospheric.seaside) > avg(top(negated, 8), p => p.atmospheric.seaside) + 0.1, "a keyword matcher that took beach literally would drift to the sea");
});

test("confidence-aware: an uncertain inference moves the ranking less than a stated fact", () => {
  const gourmand = c => analysis({
    target: {
      emotions: [{ dimension: "calm", weight: 0.7, basis: "explicit", confidence: 0.9, reason: "" }],
      textures: [{ dimension: "airy", weight: 0.6, basis: "explicit", confidence: 0.9, reason: "" }],
      accords: [{ accord: "gourmand", weight: 0.9, basis: c.basis, confidence: c.confidence, reason: "" }],
    },
  });
  const sweet = ids => avg(ids, p => p.olfactory.gourmand);
  assert.ok(sweet(top(gourmand({ basis: "explicit", confidence: 0.95 }), 8)) > sweet(top(gourmand({ basis: "inferred", confidence: 0.3 }), 8)));
  assert.deepEqual(top(gourmand({ basis: "inferred", confidence: 0.1 }), 8), top(analysis({ target: { emotions: [{ dimension: "calm", weight: 0.7, basis: "explicit", confidence: 0.9, reason: "" }], textures: [{ dimension: "airy", weight: 0.6, basis: "explicit", confidence: 0.9, reason: "" }] } }), 8), "below the minimum confidence counts for nothing");
});

test("ambiguous emotions: mixed feelings keep both sides in play instead of collapsing to one", () => {
  // Relief and guilt leaving a hospital: calm and melancholy both present, neither certain
  const mixed = analysis({
    primary_emotion: { emotion: "melancholy", description: "Guilt and sadness", basis: "inferred", confidence: 0.55 },
    secondary_emotions: [{ emotion: "calm", description: "Relief", relation: "contradicts", basis: "explicit", confidence: 0.8 }],
    target: { emotions: [
      { dimension: "melancholy", weight: 0.7, basis: "inferred", confidence: 0.55, reason: "" },
      { dimension: "calm", weight: 0.6, basis: "explicit", confidence: 0.8, reason: "" },
    ] },
  });
  const ids = top(mixed);
  assert.ok(avg(ids, p => p.emotional.calm) > catalogAvg(p => p.emotional.calm));
  assert.ok(avg(ids, p => p.emotional.melancholy) > catalogAvg(p => p.emotional.melancholy));
});

test("matching is deterministic and only returns perfumes from the database", () => {
  const a = valid(SITUATIONSHIP);
  const one = rankMemory(catalog, a);
  assert.deepEqual(one, rankMemory(catalog, a));
  assert.ok(one.length >= 10 && one.every(id => catalog.byId.has(id)));
  assert.deepEqual(matchMemory(catalog, a).picks.map(p => p.id), matchMemory(catalog, a).picks.map(p => p.id));
});

test("three distinct picks: closest overall, the feeling and the setting, with reasons from the perfume itself", () => {
  const a = valid(SITUATIONSHIP);
  const { picks } = matchMemory(catalog, a);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks.map(p => p.id)).size, 3);
  assert.deepEqual(picks.map(p => p.role), ["overall", "emotional", "atmospheric"]);
  assert.equal(picks[0].id, rankMemory(catalog, a)[0]);
  for (const p of picks) {
    assert.ok(P(p.id).olfactory.gourmand < 0.3);
    assert.ok(p.perfume.name && p.reasons.length > 0);
    for (const r of p.reasons) for (const n of r.notes) assert.ok(p.perfume.notes.includes(n), `${n} is not a note of ${p.id}`);
  }
});

test("an interpretation lens shifts the balance without breaking the reading", () => {
  assert.deepEqual(lensMultipliers({ emotions: 1.8, notes: .9, semantic: 2 }), { emotional: 1.8, olfactory: .9 });
  const place = { atmospheres: 1.9, textures: 1.6, sensory: 1.35, notes: 1.3, emotions: .55 };
  const feeling = { emotions: 1.8, sensory: .8, textures: .7, atmospheres: .55, notes: .9 };
  const a = valid(RAIN_WEDDING);
  assert.notDeepEqual(top(RAIN_WEDDING, 5, place), top(RAIN_WEDDING, 5, feeling));
  for (const lens of [place, feeling]) {
    const { picks } = matchMemory(catalog, a, { lens });
    assert.equal(new Set(picks.map(p => p.id)).size, 3);
    for (const p of picks) assert.ok(P(p.id).emotional.melancholy < 0.5, "the avoid list still applies under any lens");
  }
});
