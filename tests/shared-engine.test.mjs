// One engine for every experiential match. Describe a memory (Claude's reading and the
// on-device reading) and Music match (a song reading, with or without the visitor's
// association) must all score with js/engine/ on the canonical
// catalog (data/fragrances.json, data/vocabulary.v1.json) and get the same result
// contract back. The traditional quiz keeps its own matcher (js/matcher.js).   npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildCatalog, precomputedSemantic } from "../js/engine/index.js";
import { createAppEngine } from "../js/engine/app-adapter.js";
import { matchMemory } from "../js/memory-match.js";
import { analyzeMemory } from "../js/analyze-memory.js";
import { matchSong } from "../js/song-match.js";
import { SITUATIONSHIP } from "./fixtures/analyses.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const perfumes = J("perfumes.json"), fragrancesDoc = J("fragrances.json"), vocab = J("vocabulary.v1.json"), embeddings = J("scent-embeddings.json");
const { anchors } = J("semantic-anchors.json");

// Built the way js/catalog.js builds them for the site
const plain = buildCatalog(fragrancesDoc, vocab, { perfumes });
const semantic = buildCatalog(fragrancesDoc, vocab, { perfumes, semantic: precomputedSemantic(embeddings) });
const eng = createAppEngine({ catalog: semantic, fragrancesDoc });
const canonicalIds = new Set(fragrancesDoc.fragrances.map(f => f.id));

const readers = async () => ({
  claudeMemory: matchMemory(plain, SITUATIONSHIP),
  deviceMemory: eng.recommend("memory", await analyzeMemory("The ride back home on the bus on a rainy day after you just ended it with your situationship.", anchors)),
  song: matchSong(plain, { song: J("song-profiles.json").profiles[0].reading }),
  songWithAssociation: matchSong(plain, { song: J("song-profiles.json").profiles[3].reading, personal: SITUATIONSHIP }, { lens: "personal" }),
});

test("every experiential reader scores with the shared engine and the same result contract", { timeout: 120000 }, async () => {
  for (const [name, r] of Object.entries(await readers())) {
    assert.equal(r.engine, "sillage-engine/1", `${name} runs on js/engine/`);
    assert.equal(r.useGenre, false, `${name}: genre never ranks`);
    for (const key of ["kind", "weights", "candidates", "picks", "total", "excluded", "rerank"]) assert.ok(key in r, `${name} result has ${key}`);
    // Songs may fill the third place from the song's meaning instead of its world (js/song-match.js)
    const third = name.startsWith("song") ? ["atmospheric", "narrative"] : ["atmospheric"];
    assert.deepEqual(r.picks.slice(0, 2).map(p => p.role), ["overall", "emotional"], `${name} roles`);
    assert.ok(third.includes(r.picks[2].role), `${name} third role is ${third.join(" or ")}`);
    assert.equal(new Set(r.picks.map(p => p.id)).size, 3, `${name}: three distinct picks`);
    r.picks.forEach(p => {
      assert.ok(canonicalIds.has(p.id), `${name}: ${p.id} is in data/fragrances.json`);
      assert.equal(p.perfume.id, p.id, `${name}: the card is the same perfume`);
      assert.ok(p.profile?.v1, `${name}: the pick carries its v1 profile`);
    });
    r.candidates.forEach(c => assert.ok(canonicalIds.has(c.id), `${name}: candidate ${c.id} is canonical`));
  }
});

test("the catalog is the same one for every reader, and embeddings never change a Claude reading", () => {
  assert.deepEqual(plain.items.map(i => i.id), semantic.items.map(i => i.id));
  assert.equal(plain.vocab, semantic.vocab);
  assert.equal(plain.items.length, perfumes.length);
  // A Claude reading carries no sentence vector, so the semantic channel stays off and the
  // site can leave the 340 KB of description embeddings out of Describe a memory.
  const a = matchMemory(plain, SITUATIONSHIP), b = matchMemory(semantic, SITUATIONSHIP);
  assert.equal(a.semantic, null);
  assert.deepEqual(a.picks.map(p => p.id), b.picks.map(p => p.id));
  assert.deepEqual(a.weights, b.weights);
});

test("the app loads only the shared engine for experiential matching", () => {
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.ok(!/scent-engine|scent-profiles\.json|buildScentDb/.test(app), "the retired engine path is gone from js/app.js");
  assert.ok(!fs.existsSync(new URL("../js/scent-engine.js", import.meta.url)), "js/scent-engine.js is retired");
  // Music match does not pull in the on-device memory reader, and no audio analyzer at all
  const song = fs.readFileSync(new URL("../js/song-match.js", import.meta.url), "utf8");
  assert.ok(!/analyze-memory|audio-features|analyze-song/.test(song));
  assert.ok(!fs.existsSync(new URL("../js/analyze-song.js", import.meta.url)) && !fs.existsSync(new URL("../js/audio-features.js", import.meta.url)), "the audio analyzer is archived");
  // The quiz keeps its own matcher
  assert.match(app, /from "\.\/matcher\.js"/);
});
