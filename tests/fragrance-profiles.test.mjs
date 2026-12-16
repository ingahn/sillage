// Experiential fragrance profiles (data/fragrance-profiles.json): valid against the
// experiential vocabulary, keyed by real catalog ids, official facts mirrored exactly.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadInputs, validateProfiles, duplicateKeys, syncOfficial, groupKeys } from "../scripts/validate-profiles.mjs";

const inputs = loadInputs();

test("experiential profiles validate with no errors", () => {
  const { errors } = validateProfiles(inputs);
  assert.deepEqual(errors, []);
});

test("official blocks are in sync with data/fragrances.json", () => {
  const doc = structuredClone(inputs.doc);
  assert.equal(syncOfficial({ doc, facts: inputs.facts }), 0, "run: node scripts/validate-profiles.mjs --sync-official");
});

test("every profile uses a catalog id and the vocabulary has the requested groups", () => {
  const ids = new Set(inputs.perfumes.map(p => p.id));
  for (const id of Object.keys(inputs.doc.profiles)) assert.ok(ids.has(id), id);
  const sizes = Object.fromEntries(inputs.vocab.requiredGroups.map(g => [g, groupKeys(inputs.vocab, g).length]));
  assert.deepEqual(sizes, { emotional: 25, sensory: 21, atmospheric: 18, texture: 12, narrative: 16 });
});

test("validation catches bad data", () => {
  const bad = structuredClone(inputs);
  const [a, b, c, d] = Object.keys(bad.doc.profiles);
  const pa = bad.doc.profiles[a];
  pa.interpretation.emotional.grief = 1.4;
  pa.interpretation.emotional.joy = 0.5;
  delete pa.interpretation.texture.rough;
  pa.interpretation.sensory.sweetness = 0.333;
  pa.interpretation.semantic.summary = "Too short \u2014 and dashed.";
  pa.official.notes.status = "verified";
  bad.doc.profiles[b].interpretation = structuredClone(bad.doc.profiles[c].interpretation);
  bad.doc.profiles["not-a-real-id"] = structuredClone(pa);
  const pending = bad.doc.profiles[d];
  pending.status = "pending";
  const { errors } = validateProfiles({ ...bad, text: null });
  const has = re => assert.ok(errors.some(e => re.test(e)), `expected an error matching ${re}\n${errors.join("\n")}`);
  has(new RegExp(`${a}: emotional\\.grief must be a number from 0 to 1`));
  has(new RegExp(`${a}: emotional\\.joy is not in the vocabulary`));
  has(new RegExp(`${a}: texture\\.rough is missing`));
  has(new RegExp(`${a}: sensory\\.sweetness has more than two decimals`));
  has(/em dash in profiles\./);
  has(new RegExp(`${a}: official block does not match`));
  has(/not-a-real-id: not an id in data\/perfumes\.json/);
  has(new RegExp(`${d}: pending profile has \\d+ rated attributes`));
  has(new RegExp(`${b} and ${c} have identical profiles`));
});

test("duplicate keys are reported even though JSON.parse hides them", () => {
  assert.deepEqual(duplicateKeys('{"profiles": {"x": {"a": 1}, "y": {}, "x": {"b": [1, {"c": 2, "c": 3}]}}}'), ["profiles.x", "profiles.x.b[1].c"]);
  assert.deepEqual(duplicateKeys(inputs.text), []);
});
