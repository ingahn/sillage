// Interpretation lenses, the personalized result and feedback tuning, on the shared
// engine (js/engine/app-adapter.js, as on the site).   npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeMemory } from "../js/analyze-memory.js";
import { lensFor, matchSong } from "../js/song-match.js";
import { buildCatalog } from "../js/engine/index.js";
import { createAppEngine, APP_GROUPS } from "../js/engine/app-adapter.js";
import { composeResult } from "../js/compose-result.js";
import { LENSES, tuningFrom, TUNING } from "../js/interpretation.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const perfumes = J("perfumes.json");
const { anchors } = J("semantic-anchors.json");
// The shared engine on the canonical catalog, built as the site builds it (js/catalog.js)
const eng = createAppEngine({ perfumes, fragrancesDoc: J("fragrances.json"), vocab: J("vocabulary.v1.json"), embeddings: J("scent-embeddings.json") });
const byId = Object.fromEntries(perfumes.map(p => [p.id, p]));

const MEMORIES = [
  "Rainy afternoons in my grandma's kitchen, cinnamon cookies in the oven and a stack of old books on the table",
  "Walking home alone in the snow after the funeral, the streetlights were on but nobody was out",
  "Dancing barefoot on the beach at my best friend's birthday, sun going down and everyone laughing",
];
const cache = {};
const read = async t => (cache[t] ||= await analyzeMemory(t, anchors));

test("lenses are configuration: every lens id is unique and overall changes nothing", async () => {
  for (const kind of ["memory", "song"]) {
    const ids = LENSES[kind].map(l => l.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids[0], "overall");
    assert.deepEqual(LENSES[kind][0].weights, {});
    // Lenses only reweight groups the engine knows; none names a perfume
    // (song lenses may also weight the story, which a song reading carries)
    LENSES[kind].forEach(l => Object.keys(l.weights).forEach(k => assert.ok(APP_GROUPS.includes(k) || (kind === "song" && k === "narrative"), `${l.id}: ${k}`)));
  }
  const a = await read(MEMORIES[0]);
  assert.deepEqual(eng.recommend("memory", a).picks.map(p => p.id), eng.recommend("memory", a, { lens: "overall" }).picks.map(p => p.id));
});

test("a lens shifts the weights toward what it reads for", { timeout: 120000 }, async () => {
  const a = await read(MEMORIES[0]);
  const w = l => eng.recommend("memory", a, { lens: l }).weights;
  assert.ok(w("emotional").emotions > w("overall").emotions);
  assert.ok(w("surroundings").atmospheres > w("overall").atmospheres);
  assert.ok(w("artistic").semantic > w("overall").semantic);
  // Some lens leads to a different set of perfumes for at least one memory
  let changed = 0;
  for (const t of MEMORIES) {
    const m = await read(t), base = eng.recommend("memory", m).picks.map(p => p.id).join();
    for (const l of ["emotional", "surroundings", "artistic"]) if (eng.recommend("memory", m, { lens: l }).picks.map(p => p.id).join() !== base) changed++;
  }
  assert.ok(changed >= 3, `lenses should matter (${changed} changed)`);
});

test("a song lens that has nothing to lead with says so and falls back", () => {
  const lib = J("song-profiles.json").profiles;
  const reading = structuredClone(lib.find(p => p.title === "Hush").reading);
  // The sound of this recording isn't documented: the sound lens can't lead
  for (const k of ["texture", "instrumentation", "vocals"]) reading.sonic[k] = { known: false, description: "", basis: "inferred", confidence: 0 };
  const sonic = lensFor("sonic", { song: reading, personal: null });
  assert.equal(sonic.lens.id, "overall");
  assert.match(sonic.limited, /isn't documented well enough/);
  // No association yet: the personal lens can't lead
  assert.match(lensFor("personal", { song: reading, personal: null }).limited, /what the song means to you/);
  const cat = buildCatalog(J("fragrances.json"), J("vocabulary.v1.json"), { perfumes });
  const r = matchSong(cat, { song: reading }, { lens: "sonic" });
  assert.equal(r.lens, "sonic");
  assert.equal(r.appliedLens, "overall");
  assert.deepEqual(r.picks.map(p => p.id), matchSong(cat, { song: reading }).picks.map(p => p.id), "falls back to the balanced reading");
});

test("the result: a unique title, three distinct picks, facts only from the database, no em dashes", { timeout: 120000 }, async () => {
  const titles = new Set();
  for (const t of MEMORIES) {
    const a = await read(t);
    for (const lens of LENSES.memory.map(l => l.id)) {
      const r = eng.recommend("memory", a, { lens });
      const c = composeResult("memory", a, r);
      titles.add(c.title);
      assert.equal(new Set(c.picks.map(p => p.id)).size, 3);
      assert.equal(c.picks[0].role, "overall");
      assert.ok(c.tags.emotional.length > 0 && c.palette.length > 0);
      const all = [c.title, c.interpretation, ...c.picks.flatMap(p => [p.facts, p.interpretation, p.why])].join(" ");
      assert.ok(!/—/.test(all), "no em dashes");
      assert.ok(!/you mentioned \w+, so|is \w+, so we chose|accuracy|% match/i.test(all), "no keyword justifications or accuracy claims");
      c.picks.forEach(p => {
        const real = byId[p.id].notes;
        // Every note named in the facts line is a listed note
        const listed = p.facts.match(/lists (.+?)\./)[1].split(/, | and /);
        listed.forEach(n => assert.ok(real.includes(n), `${p.id}: ${n}`));
        // The reading only puts real notes in this perfume ("its X")
        [...p.interpretation.matchAll(/\bits ([a-z' -]+?) (?:feels?|holds?|brings?|carr|and )/g)].forEach(([, n]) => {
          assert.ok(real.map(x => x.toLowerCase()).some(x => n.includes(x)), `${p.id}: "${n}"`);
        });
      });
    }
  }
  assert.ok(titles.size >= 9, `titles should vary with the input and lens: ${[...titles].join(" | ")}`);
});

test("feedback tuning needs enough answers and stays bounded", { timeout: 120000 }, async () => {
  const no = aspect => ({ aspect, verdict: "no" });
  assert.deepEqual(tuningFrom([no("feeling"), no("feeling")]), {}, "two answers are not enough");
  const t = tuningFrom(Array(10).fill(no("atmosphere")));
  assert.ok(t.atmospheres > 1 && t.atmospheres <= 1 + TUNING.maxBoost);
  assert.equal(t.emotions, undefined);
  assert.deepEqual(tuningFrom(Array(5).fill({ aspect: "feeling", verdict: "yes" })), {});
  // Tuning only reweights: the sum of weights stays 1
  const w = eng.recommend("memory", await read(MEMORIES[0]), { tuning: t }).weights;
  // Every engine group, the story included, reaches the result layer (weights are rounded to 3 decimals)
  assert.ok(Math.abs(Object.values(w).reduce((a, b) => a + b, 0) - 1) < .005);
});
