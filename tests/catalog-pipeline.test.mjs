// The fragrance intake pipeline (scripts/catalog/): checking entries, duplicates, the
// import transaction, embeddings checks and recommendation eligibility. Uses invented
// test perfumes from an invented house; nothing here is written to data/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, cpSync, readFileSync, existsSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { loadRecords, loadVocabulary, readJSON, ROOT, GENERATED, FACT_KEYS } from "../scripts/lib/fragrance-lib.mjs";
import { migrate } from "../scripts/migrate-fragrances.mjs";
import { validate } from "../scripts/validate-fragrances.mjs";
import { checkScentAssets } from "../scripts/build-scent-profiles.mjs";
import { generateCore } from "../scripts/catalog/generate.mjs";
import { applyTransaction, checkRecords } from "../scripts/catalog/build.mjs";
import { checkBatch, entryToRecord, autofill, parseCsv, requestsFrom, profileSpread, sharedRun } from "../scripts/catalog/intake.mjs";
import { findDuplicates, proposeId, normBrand, normName } from "../scripts/catalog/identity.mjs";
import { eligibility } from "../scripts/catalog/regress.mjs";
import { findMatches } from "../js/matcher.js";

const records = loadRecords();
const vocab = loadVocabulary();
const ctx = { records, vocab, spread: profileSpread(migrate(records, vocab).doc, vocab) };
const URL1 = "https://example.com/products/quiet-fig";
const NEXT = Math.max(...records.map(r => r.listOrder)) + 1; // the next free list position

// A complete, valid entry for an invented perfume.
function entry(over = {}) {
  const name = over.name ?? "Quiet Fig";
  const url = over.url ?? URL1;
  const facts = Object.fromEntries(FACT_KEYS.map(k => [k, { value: null, status: "unknown", sources: [] }]));
  Object.assign(facts, {
    brand: { value: "Maison Testeur", status: "verified", sources: ["official"] },
    name: { value: name, status: "verified", sources: ["official"] },
    concentration: { value: "Eau de Parfum", status: "verified", sources: ["official"] },
    notes: { value: { top: ["fig leaf", "bergamot"], heart: ["fig", "jasmine"], base: ["cedar", "musk"] }, status: "verified", sources: ["official"] },
    productUrl: { value: url, status: "verified", sources: ["official"] },
    retail: { value: { amount: 95, currency: "USD", sizeMl: 50, checked: "2026-12-20" }, status: "verified", sources: ["official"] },
  });
  return {
    decision: "approve", decisionNote: null,
    request: { brand: "Maison Testeur", name, url },
    id: over.id ?? proposeId({ request: { brand: "Maison Testeur", name } }, records),
    aliases: [], notDuplicateOf: [],
    listing: { name, brand: "Maison Testeur", styles: ["fresh", "woody"], vibes: ["clean"], occasions: ["everyday", "work"], seasons: ["spring", "summer"], strength: "light", price: "mid", notes: ["fig leaf", "fig", "cedar", "musk"], dislikeTags: ["musk"], blurb: "Green fig leaves and pale cedar, quiet enough for an office and fresh enough for August." },
    card: { nick: "the shaded courtyard", smells: "a fig tree in the shade at noon, leaves warm on one side and cool on the other" },
    shop: { url },
    facts,
    sources: [{ id: "official", kind: "official-product-page", url, title: "Maison Testeur, Quiet Fig", accessed: "2026-12-20" }],
    community: null,
    profile: {
      status: "draft", confidence: 0.6,
      dimensions: { temperature: 0.4, sweetness: 0.15, density: 0.25, intensity: 0.3, airiness: 0.65, brightness: 0.6, freshness: 0.7, wetness: 0.35 },
      emotional: { calm: 0.7, comfort: 0.4, nostalgia: 0.3, joy: 0.2 },
      olfactory: { green: 0.8, woody: 0.5, fruity: 0.3, musky: 0.2, citrus: 0.2 },
      atmospheric: { garden: 0.8, sunlit: 0.5, nature: 0.4 },
      textural: { silky: 0.3 },
      narrative: { sanctuary: 0.5, escape: 0.3 },
      aesthetic: { minimalist: 0.6, cottagecore: 0.4 },
      semanticDescription: "Shade under a fig tree: milky green leaf and pale cedar, more courtyard than fruit bowl, calm and a little nostalgic.",
      palette: ["#7a9a5b", "#e8e2cf"],
      provenance: { method: "editorial-inference", author: "Test", createdAt: "2026-12-20", basis: ["official note list"], reviewedBy: null, reviewedAt: null },
    },
    ...over.extra,
  };
}
const batchOf = (...fragrances) => ({ intakeVersion: 1, batch: "test-batch", createdAt: "2026-12-20", preparedBy: "Test", requestedBy: "Test", vocabularyVersion: vocab.vocabularyVersion, fragrances });
const check = (...es) => checkBatch(batchOf(...es), ctx);
const hasError = (r, re) => assert.ok(r.errors.some(m => re.test(m)), `expected an error matching ${re}, got:\n${r.errors.join("\n")}`);

test("one valid fragrance is ready and builds into a valid catalog", async () => {
  const [r] = check(entry());
  assert.equal(r.status, "ready", r.errors.join("\n"));
  const rec = entryToRecord(entry(), batchOf(), NEXT);
  const all = [...records, rec];
  assert.deepEqual(checkRecords(all), []);
  const { doc, tables, errors } = generateCore(all, vocab);
  assert.deepEqual(errors, []);
  const v = await validate(doc, tables);
  assert.deepEqual(v.errors, []);
  assert.equal(tables.perfumes.at(-1).id, rec.id);
  assert.equal(doc.fragrances.at(-1).profile.provenance.batch, "test-batch");
});

test("several valid fragrances get distinct ids and consecutive list positions", () => {
  const a = entry(), b = entry({ name: "Salt Iris", url: "https://example.com/products/salt-iris" });
  b.profile = { ...structuredClone(b.profile), olfactory: { floral: 0.7, aquatic: 0.4, musky: 0.3 }, atmospheric: { seaside: 0.8, rainy: 0.3 } };
  b.listing.notes = ["fig leaf", "cedar"];
  const rs = check(a, b);
  assert.deepEqual(rs.map(r => r.status), ["ready", "ready"], rs.flatMap(r => r.errors).join("\n"));
  assert.notEqual(rs[0].id, rs[1].id);
  const recs = [a, b].map((e, i) => entryToRecord(e, batchOf(), NEXT + i));
  assert.deepEqual(recs.map(r => r.listOrder), [NEXT, NEXT + 1]);
});

test("a perfume already in the catalog is skipped; a flanker waits for a person", () => {
  const dupe = entry({ name: "Libre", id: "ysl-libre-new" });
  dupe.facts.brand.value = dupe.listing.brand = "YSL";
  const [r] = check(dupe);
  assert.equal(r.status, "skipped");
  assert.equal(r.duplicates[0].with, "ysl-libre");

  const flanker = entry({ name: "Libre Intense" });
  flanker.facts.brand.value = flanker.listing.brand = "Saint Laurent";
  const [f] = check(flanker);
  assert.equal(f.status, "blocked");
  hasError(f, /possible duplicate of ysl-libre/);
  flanker.notDuplicateOf = ["ysl-libre"];
  flanker.decisionNote = "Libre Intense is a separate, stronger flanker.";
  assert.equal(check(flanker)[0].review.length, 0);
});

test("duplicate detection sees through spelling, accents and brand aliases", () => {
  assert.equal(normBrand("Lancôme Paris"), normBrand("lancome"));
  assert.equal(normBrand("MFK"), normBrand("Maison Francis Kurkdjian"));
  assert.equal(normName("Libre Eau de Parfum", "YSL"), "libre");
  const typo = findDuplicates({ request: { brand: "Maison Francis Kurkdjian", name: "Bacarat Rouge 540" } }, records);
  assert.equal(typo[0]?.with, "mfk-br540");
});

test("missing required fields block an entry", () => {
  const e = entry();
  e.listing.vibes = [];
  e.card = null;
  e.facts.brand = { value: null, status: "unknown", sources: [] };
  e.profile.emotional = null;
  const [r] = check(e);
  assert.equal(r.status, "blocked");
  hasError(r, /listing vibes must be a non-empty list/);
  hasError(r, /missing results-card copy/);
  hasError(r, /fact brand must be filled in/);
  hasError(r, /profile group emotional is not evaluated/);
});

test("invalid numbers block an entry", () => {
  const e = entry();
  e.profile.emotional.calm = 1.4;
  e.profile.dimensions.sweetness = 0.155;
  e.profile.confidence = 2;
  const [r] = check(e);
  hasError(r, /emotional\.calm must be a number from 0 to 1/);
  hasError(r, /dimensions\.sweetness has more than 2 decimals/);
  hasError(r, /confidence must be a number from 0 to 1/);
});

test("unsupported vocabulary and quiz values block an entry", () => {
  const e = entry();
  e.profile.emotional.euphoria = 0.5;
  e.listing.vibes = ["dreamy"];
  e.listing.price = "cheap";
  const [r] = check(e);
  hasError(r, /"euphoria" is not in the emotional vocabulary/);
  hasError(r, /listing vibes "dreamy" is not a quiz option/);
  hasError(r, /listing price must be one of/);
});

test("facts, links and copy must come from the research", () => {
  const e = entry();
  e.shop = { url: "https://example.com/made-up" };
  e.facts.releaseYear = { value: 2019, status: "unverified", sources: [] };
  e.profile.semanticDescription = "Shade under a fig tree: milky green leaf and pale cedar, a garden in the afternoon light.";
  e.facts.officialDescription = { value: "A milky green leaf and pale cedar, a garden in the afternoon light.", status: "verified", sources: ["official"] };
  e.card.nick = `the fig ${String.fromCharCode(0x2014)} in shade`;
  e.profile.status = "reviewed";
  e.profile.provenance.reviewedBy = "Claude";
  const [r] = check(e);
  hasError(r, /shop\.url must be the address of a checked/);
  hasError(r, /releaseYear has a value but cites no source/);
  hasError(r, /repeats \d+ words in a row/);
  hasError(r, /em dash/);
  hasError(r, /only a person can mark a profile reviewed/);
  assert.ok(sharedRun("one two three four", "zero two three four five") === 3);
});

test("listing notes must be official notes; derivable fields fill themselves", () => {
  const e = entry();
  e.listing.notes = ["fig", "oud"];
  hasError(check(e)[0], /listing note "oud" is not in the official notes/);
  const blank = entry();
  Object.assign(blank.listing, { notes: [], dislikeTags: [], price: null });
  const filled = autofill(blank, records);
  assert.deepEqual(blank.listing.notes, ["fig leaf", "bergamot", "fig", "jasmine", "cedar", "musk"]);
  assert.ok(blank.listing.dislikeTags.includes("citrus") && blank.listing.dislikeTags.includes("musk"));
  assert.equal(blank.listing.price, "mid");
  assert.ok(filled.length >= 3);
});

test("embeddings must exist for every perfume, with the site's model and size", () => {
  const perfumes = readJSON(join(ROOT, GENERATED.perfumes));
  const cards = Object.fromEntries(records.map(r => [r.id, r.card]));
  const files = Object.fromEntries(["scentProfiles", "embeddings", "anchors"].map(k => [k, readJSON(join(ROOT, GENERATED[k]))]));
  assert.deepEqual(checkScentAssets({ perfumes, cards }, files), []);
  const missing = structuredClone(files);
  delete missing.embeddings.vectors["glossier-you"];
  assert.ok(checkScentAssets({ perfumes, cards }, missing).some(p => /glossier-you has no embedding/.test(p)));
  const wrong = structuredClone(files);
  wrong.embeddings.vectors["ag-cloud"] = wrong.embeddings.vectors["ag-cloud"].slice(0, 100);
  wrong.embeddings.model = "some/other-model";
  const problems = checkScentAssets({ perfumes, cards }, wrong);
  assert.ok(problems.some(p => /ag-cloud embedding is not 384 numbers/.test(p)));
  assert.ok(problems.some(p => /uses some\/other-model/.test(p)));
  const added = [...perfumes, { ...perfumes[0], id: "maison-testeur-quiet-fig" }];
  assert.ok(checkScentAssets({ perfumes: added, cards }, files).some(p => /stale|has no embedding/.test(p)));
});

// A throwaway copy of the catalog and its generated files.
function sandbox() {
  const root = mkdtempSync(join(tmpdir(), "sillage-catalog-"));
  cpSync(join(ROOT, "data/catalog"), join(root, "data/catalog"), { recursive: true });
  for (const f of Object.values(GENERATED)) { mkdirSync(dirname(join(root, f)), { recursive: true }); cpSync(join(ROOT, f), join(root, f)); }
  return root;
}
const snapshot = root => Object.fromEntries([...readdirSync(join(root, "data/catalog")).map(f => `data/catalog/${f}`), ...Object.values(GENERATED)].map(f => [f, readFileSync(join(root, f), "utf8")]));

test("a failed import leaves every file exactly as it was", async () => {
  const root = sandbox();
  const before = snapshot(root);
  const rec = entryToRecord(entry(), batchOf(), NEXT);
  const { files } = generateCore([...records, rec], vocab);
  const res = await applyTransaction({ root, newRecords: [rec], files, verify: async () => { throw new Error("tests failed"); } });
  assert.equal(res.ok, false);
  assert.match(res.reason, /tests failed/);
  assert.deepEqual(snapshot(root), before);
  assert.ok(!existsSync(join(root, `data/catalog/${rec.id}.json`)));
});

test("an import never overwrites an existing record", async () => {
  const root = sandbox();
  const before = snapshot(root);
  const clash = { ...entryToRecord(entry(), batchOf(), NEXT), id: "glossier-you" };
  const res = await applyTransaction({ root, newRecords: [clash], files: {}, verify: async () => {} });
  assert.equal(res.ok, false);
  assert.match(res.reason, /never overwritten/);
  assert.deepEqual(snapshot(root), before);
});

test("a successful import keeps every existing id and record; importing again does nothing", async () => {
  const root = sandbox();
  const before = snapshot(root);
  const e = entry();
  const rec = entryToRecord(e, batchOf(), NEXT);
  const all = [...records, rec];
  const { files } = generateCore(all, vocab);
  const res = await applyTransaction({ root, newRecords: [rec], files, verify: async () => {} });
  assert.equal(res.ok, true, res.reason);
  for (const [f, t] of Object.entries(before)) if (f.startsWith("data/catalog/")) assert.equal(readFileSync(join(root, f), "utf8"), t, `${f} changed`);
  const after = loadRecords(join(root, "data/catalog"));
  assert.deepEqual(after.map(r => r.id), [...records.map(r => r.id), rec.id]);
  const perfumes = JSON.parse(readFileSync(join(root, GENERATED.perfumes), "utf8"));
  for (const r of records) assert.ok(perfumes.some(p => p.id === r.id));

  // The same batch again: already in the catalog, so skipped
  const again = checkBatch(batchOf(e), { ...ctx, records: after });
  assert.equal(again[0].status, "skipped");
});

test("a new perfume renders and is reachable by the quiz, memory and music matchers", async () => {
  const rec = entryToRecord(entry(), batchOf(), NEXT);
  const all = [...records, rec];
  const { doc, tables, files } = generateCore(all, vocab);
  // The generated website modules load and carry the new perfume
  const dir = mkdtempSync(join(tmpdir(), "sillage-render-"));
  mkdirSync(join(dir, "js"));
  for (const f of ["js/shop.js", "js/profiles.js"]) writeFileSync(join(dir, f), files[f]);
  const { SHOP } = await import(join(dir, "js/shop.js"));
  const { PROFILES } = await import(join(dir, "js/profiles.js"));
  assert.equal(SHOP[rec.id].url, URL1);
  assert.equal(PROFILES[rec.id].nick, "the shaded courtyard");
  // Quiz answers that describe it find it
  const mine = findMatches(tables.perfumes, { styles: ["fresh", "woody"], vibe: "clean", occasion: "everyday", season: "spring", strength: "light", budget: "mid", likes: [], dislikes: [] }, 120);
  assert.ok(mine.findIndex(m => m.perfume.id === rec.id) < 10);
  // The engine keeps it; with an embedding it is found first by a target that describes it
  const embeddings = structuredClone(readJSON(join(ROOT, GENERATED.embeddings)));
  embeddings.vectors[rec.id] = embeddings.vectors["glossier-you"].map((x, i) => (i % 2 ? -x : x));
  const [row] = eligibility([rec.id], { perfumes: tables.perfumes, fragrancesDoc: doc, vocab, embeddings });
  assert.equal(row.engineEligible, true);
  assert.equal(row.memoryRank, 1);
  assert.equal(row.songRank, 1);
  assert.equal(row.ok, true);
});

test("batch requests come from names, URLs, CSV or JSON", () => {
  const rows = parseCsv('brand,name,url\nDiptyque,"Orphéon, EDP",\n"Le Labo",Santal 33,https://www.lelabofragrances.com/santal-33\n');
  assert.deepEqual(rows[0], { brand: "Diptyque", name: "Orphéon, EDP", url: "" });
  const reqs = requestsFrom(["Byredo | Gypsy Water", "https://example.com/p/x", "list.csv"], () => "brand,name\nAesop,Hwyl\n");
  assert.deepEqual(reqs.map(r => r.brand), ["Byredo", null, "Aesop"]);
  assert.throws(() => requestsFrom(["just a name"]), /Not understood/);
});
