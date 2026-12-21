// What a reading says to avoid, after the live check of Dec 20, 2026: a narrow accord
// (oud) counts only against perfumes its family dominates, only the five most severe
// items count, and "expansive" no longer means outdoors. No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { contradictionPenalty } from "../js/engine/similarity.js";
import { fromClaudeSongReading, POLE_MAP } from "../js/engine/target.js";
import { AVOID } from "../js/engine/config.js";

const vocab = JSON.parse(fs.readFileSync(new URL("../data/vocabulary.v1.json", import.meta.url), "utf8"));
const lib = JSON.parse(fs.readFileSync(new URL("../data/song-profiles.json", import.meta.url), "utf8"));
const base = lib.profiles[0].reading;
const withAvoid = avoid => fromClaudeSongReading(vocab, { ...base, avoid: { emotions: [], atmospheres: [], textures: [], sensory: [], accords: [], ...avoid } });
const profile = olfactory => ({ olfactory, emotional: {}, atmospheric: {}, textural: {}, dimensions: {} });

test("avoiding oud doesn't count against a softly woody perfume, only a heavily woody one", () => {
  const t = withAvoid({ accords: [{ accord: "oud", severity: .6, reason: "too heavy" }] });
  assert.equal(t.avoid.find(a => a.path === "olfactory.woody").direction, "high");
  assert.equal(contradictionPenalty(t, profile({ woody: .4 })).total, 0);
  assert.ok(contradictionPenalty(t, profile({ woody: .95 })).total > 0);
});

test("avoiding a whole family still counts against any perfume that carries it", () => {
  const t = withAvoid({ accords: [{ accord: "citrus", severity: .6, reason: "too bright" }] });
  assert.equal(t.avoid.find(a => a.path === "olfactory.citrus").direction, undefined);
  assert.ok(contradictionPenalty(t, profile({ citrus: .4 })).total > 0);
});

test("only the most severe avoid items count, so a long list can't sink every perfume", () => {
  assert.equal(AVOID.maxItems, 5);
  const fams = ["citrus", "green", "aromatic", "fruity", "spicy", "amber", "vanilla", "leather"];
  const avoid = fams.map((f, i) => ({ path: `olfactory.${f}`, severity: .9 - i * .1, label: f }));
  const t = { groups: {}, confidence: {}, avoid };
  const p = profile(Object.fromEntries(fams.map(f => [f, .8])));
  assert.deepEqual(contradictionPenalty(t, p).hits.map(h => h.id), fams.slice(0, 5).map(f => `avoid:olfactory.${f}`));
});

test("an expansive song isn't read as outdoors", () => {
  assert.equal(POLE_MAP["intimacy-expansiveness"].high, undefined);
  const t = fromClaudeSongReading(vocab, { ...base, poles: [{ pole: "intimacy-expansiveness", value: .9, basis: "inferred", confidence: .8, reason: "a crowd" }] });
  const b = fromClaudeSongReading(vocab, { ...base, poles: [] });
  assert.equal(t.groups.atmospheric.nature, b.groups.atmospheric.nature);
  assert.equal(t.groups.atmospheric.seaside, b.groups.atmospheric.seaside);
});
