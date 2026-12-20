// Fragrance database (schema v1): built from data/catalog/, current, valid, and keeps every
// id and website field.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { migrate } from "../scripts/migrate-fragrances.mjs";
import { validate } from "../scripts/validate-fragrances.mjs";
import { PATHS, readJSON, loadVocabulary, loadRecords, groupKeys } from "../scripts/lib/fragrance-lib.mjs";

const legacy = readJSON(PATHS.legacy);
const { doc, text, errors: migrationErrors } = migrate();

test("migration runs cleanly and data/fragrances.json is up to date", () => {
  assert.deepEqual(migrationErrors, []);
  assert.equal(readFileSync(PATHS.output, "utf8"), text, "run: npm run catalog:build");
});

test("every perfume keeps its id, order and website fields", () => {
  const records = loadRecords();
  assert.deepEqual(doc.fragrances.map(f => f.id), legacy.map(p => p.id));
  assert.deepEqual(records.map(r => r.id), legacy.map(p => p.id));
  doc.fragrances.forEach((f, i) => assert.deepEqual(f.catalog.perfume, legacy[i]));
  // The 120 perfumes of the Dec 2026 catalog must never lose their ids
  const original = JSON.parse(readFileSync(new URL("./fixtures/catalog-ids-2026-12.json", import.meta.url)));
  for (const id of original) assert.ok(legacy.some(p => p.id === id), `${id} disappeared`);
});

test("validation reports no errors", async () => {
  const { errors } = await validate(doc);
  assert.deepEqual(errors, []);
});

test("validation catches bad data", async () => {
  const bad = structuredClone(doc);
  const f = bad.fragrances.find(x => x.profile.status === "draft");
  f.profile.emotional.joy = 1.4;
  f.profile.emotional.euphoria = 0.5;
  f.facts.releaseYear = { value: 1999, status: "verified", sources: ["legacy-catalog"] };
  bad.fragrances.push(structuredClone(bad.fragrances[0]));
  bad.count++;
  const { errors } = await validate(bad);
  const has = re => assert.ok(errors.some(e => re.test(e)), `expected an error matching ${re}`);
  has(/emotional\.joy must be a number from 0 to 1/);
  has(/unsupported vocabulary emotional\.euphoria/);
  has(/releaseYear is "verified" but cites no source with a url/);
  has(/duplicate id/);
});

test("profiled fragrances are complete and distinct; pending ones are all null", () => {
  const vocab = loadVocabulary();
  const done = doc.fragrances.filter(f => f.profile.status !== "pending");
  assert.ok(done.length >= 30, `only ${done.length} profiles`);
  for (const f of doc.fragrances) {
    for (const g of vocab.requiredGroups) {
      const vals = groupKeys(vocab, g).map(k => f.profile[g][k]);
      if (f.profile.status === "pending") assert.ok(vals.every(v => v === null), `${f.id} ${g}`);
      else assert.ok(vals.every(v => typeof v === "number"), `${f.id} ${g}`);
    }
  }
  const roses = done.filter(f => f.profile.olfactory.rose >= 0.5);
  assert.ok(roses.length >= 4, "the sample should contrast several rose fragrances");
  const temps = new Set(roses.map(f => f.profile.dimensions.temperature));
  assert.ok(temps.size >= 3, "rose fragrances should not share one generic temperature");
});
