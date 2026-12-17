// Experimental v2 (experimental/v2/): the experiential vocabulary and profiles stay valid,
// keyed by real catalog ids with catalog facts mirrored exactly, and stay out of the
// website until the migration plan in experimental/v2/README.md is carried out.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadInputs, validateProfiles, duplicateKeys, syncCatalogFacts, groupKeys } from "../experimental/v2/scripts/validate-profiles.mjs";

const inputs = loadInputs();

test("experiential profiles validate with no errors", () => {
  const { errors } = validateProfiles(inputs);
  assert.deepEqual(errors, []);
});

test("catalogFacts blocks are in sync with data/fragrances.json", () => {
  const doc = structuredClone(inputs.doc);
  assert.equal(syncCatalogFacts({ doc, facts: inputs.facts }), 0, "run: node experimental/v2/scripts/validate-profiles.mjs --sync-facts");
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
  pa.catalogFacts.notes.status = "verified";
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
  has(new RegExp(`${a}: catalogFacts block does not match`));
  has(/not-a-real-id: not an id in data\/perfumes\.json/);
  has(new RegExp(`${d}: pending profile has \\d+ rated attributes`));
  has(new RegExp(`${b} and ${c} have identical profiles`));
});

test("duplicate keys are reported even though JSON.parse hides them", () => {
  assert.deepEqual(duplicateKeys('{"profiles": {"x": {"a": 1}, "y": {}, "x": {"b": [1, {"c": 2, "c": 3}]}}}'), ["profiles.x", "profiles.x.b[1].c"]);
  assert.deepEqual(duplicateKeys(inputs.text), []);
});

test("v2 is marked experimental and nothing the website runs reads it", () => {
  assert.equal(inputs.doc.status, "experimental");
  assert.equal(inputs.vocab.status, "experimental");
  const root = new URL("..", import.meta.url).pathname;
  const files = [];
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(js|mjs|json|html)$/.test(e.name)) files.push(full);
    }
  };
  for (const d of ["js", "server", "public"]) walk(path.join(root, d));
  files.push(path.join(root, "index.html"), path.join(root, "vite.config.js"));
  const v2 = /experimental\/v2|scent-vocabulary|fragrance-profiles\.json|vocabulary\.v2/;
  const leaks = files.filter(f => fs.existsSync(f) && v2.test(fs.readFileSync(f, "utf8"))).map(f => path.relative(root, f));
  assert.deepEqual(leaks, [], "runtime code must not load the experimental v2 data");
  // The canonical vocabulary is still v1
  assert.equal(JSON.parse(fs.readFileSync(path.join(root, "data/fragrances.json"), "utf8")).vocabularyVersion, "1.0.0");
});

test("no profile presents a catalog fact as verified unless data/fragrances.json verified it", () => {
  const records = new Map(inputs.facts.fragrances.map(f => [f.id, f]));
  for (const [id, p] of Object.entries(inputs.doc.profiles)) {
    for (const [k, f] of Object.entries(p.catalogFacts)) {
      if (f && typeof f === "object" && f.status === "verified") assert.equal(records.get(id).facts[k]?.status, "verified", `${id}.${k}`);
    }
    assert.ok(!("official" in p), `${id} still has an official block`);
  }
});
