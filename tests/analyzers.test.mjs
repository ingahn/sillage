// Tests for the on-device memory analyzer, scored by the shared engine
// (js/engine/ through js/engine/app-adapter.js, as on the site), run against the real
// perfume data and the real embedding model (downloaded on first run).   npm test
// The song analyzer's tests moved to archive/audio-analysis/tests/ with the analyzer (Phase E).
// Until Phase C of the Dec 16 2026 reconciliation these ran on the retired js/scent-engine.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeMemory } from "../js/analyze-memory.js";
import { createAppEngine } from "../js/engine/app-adapter.js";
import { explainAll } from "../js/explain.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const perfumes = J("perfumes.json");
const { anchors } = J("semantic-anchors.json");
// The shared engine on the canonical catalog, built as the site builds it (js/catalog.js)
const eng = createAppEngine({ perfumes, fragrancesDoc: J("fragrances.json"), vocab: J("vocabulary.v1.json"), embeddings: J("scent-embeddings.json") });
const allNotes = [...new Set(perfumes.flatMap(p => p.notes.map(n => n.toLowerCase())))];

const memo = {};
async function runMemory(text) {
  if (!memo[text]) {
    const a = await analyzeMemory(text, anchors);
    const r = eng.recommend("memory", a);
    memo[text] = { a, r, ids: r.picks.map(p => p.id), ex: explainAll(r, a, "memory") };
  }
  return memo[text];
}
const primary = a => a.primaryEmotions.map(x => x.emotion);
const shared = (x, y) => x.filter(id => y.includes(id)).length;


/* ---------- Memories: same words, different meaning ---------- */

test("a rainy ride home after a breakup is not read as cozy home comfort", { timeout: 120000 }, async () => {
  const sad = await runMemory("A rainy bus ride home after ending a situationship.");
  const cozy = await runMemory("Rainy afternoons at home baking cinnamon cookies with my mom while the windows fogged up.");
  assert.equal(sad.a.centralEvent?.label, "the end of a relationship");
  assert.ok(sad.a.environment.headingHome, "home is the destination");
  assert.ok(primary(sad.a).includes("melancholy"));
  assert.ok(!primary(sad.a).includes("comfort"));
  assert.ok(sad.a.profile.atmospheres.domestic < .3, "no domestic scene");
  assert.ok(sad.a.profile.atmospheres.rainy > .6 && sad.a.profile.atmospheres.urban > .5);
  assert.ok(primary(cozy.a).includes("comfort"));
  assert.ok(cozy.a.profile.atmospheres.domestic > .6);
  assert.ok(sad.a.temperature < cozy.a.temperature, "the breakup runs cooler");
  assert.ok(shared(sad.ids, cozy.ids) <= 1, `picks should differ: ${sad.ids} / ${cozy.ids}`);
});

test("the same beach means grief in one memory and fun in another", { timeout: 120000 }, async () => {
  const loss = await runMemory("The beach the last time I saw my grandpa before he passed away.");
  const party = await runMemory("Spring break at the beach with my friends, we danced until sunrise.");
  assert.equal(loss.a.centralEvent?.label, "a loss");
  assert.ok(primary(loss.a).some(e => ["melancholy", "longing", "nostalgia"].includes(e)));
  assert.ok(primary(party.a).some(e => ["joy", "playfulness"].includes(e)));
  assert.ok(loss.a.profile.atmospheres.seaside > .6 && party.a.profile.atmospheres.seaside > .6);
  assert.equal(shared(loss.ids, party.ids), 0, `picks should differ: ${loss.ids} / ${party.ids}`);
});

test("a negated feeling is not counted as that feeling", { timeout: 120000 }, async () => {
  const { a } = await runMemory("I wasn't sad at all that night, I was so happy we finally got to the concert.");
  assert.ok(a.profile.emotions.joy > a.profile.emotions.melancholy);
});

test("an emotionally complex memory keeps both sides", { timeout: 120000 }, async () => {
  const { a } = await runMemory("My wedding day was perfect, but my dad wasn't there to see it.");
  assert.equal(a.centralEvent?.label, "a wedding");
  assert.ok(a.profile.emotions.longing > .3, "the absence registers as longing");
  assert.ok(a.progression || a.contradictions.length, "the turn is noticed");
});

test("an ambiguous memory is flagged and reads as a looser match", { timeout: 120000 }, async () => {
  const { a, r } = await runMemory("It was fine I guess.");
  assert.ok(a.ambiguous);
  assert.ok(a.missing.some(m => m.includes("enough detail")));
  assert.equal(a.contradictions.length, 0);
  assert.equal(r.picks.length, 3);
});

/* ---------- The pipeline ---------- */

test("the same input always gives the same three, from the database, all distinct", { timeout: 120000 }, async () => {
  const text = "Walking alone through the city at midnight after the party, still buzzing.";
  const one = eng.recommend("memory", await analyzeMemory(text, anchors)).picks.map(p => p.id);
  const two = eng.recommend("memory", await analyzeMemory(text, anchors)).picks.map(p => p.id);
  assert.deepEqual(one, two);
  assert.equal(new Set(one).size, 3);
  one.forEach(id => assert.ok(eng.facts[id], `${id} is in the database`));
});

test("the candidate list is the top 20 and the roles are the three promised", { timeout: 120000 }, async () => {
  const { r } = await runMemory("A rainy bus ride home after ending a situationship.");
  assert.equal(r.candidates.length, 20);
  assert.deepEqual(r.picks.map(p => p.role), ["overall", "emotional", "atmospheric"]);
});

test("explanations only name notes the perfume really has, or that the visitor named", { timeout: 120000 }, async () => {
  for (const text of Object.keys(memo)) {
    const { r, ex, a } = memo[text];
    r.picks.forEach((p, i) => {
      const own = p.perfume.notes.map(n => n.toLowerCase());
      const said = a.input.toLowerCase();
      const line = ex.picks[i].toLowerCase();
      allNotes.filter(n => n.length > 3 && new RegExp(`\\b${n}\\b`).test(line))
        .forEach(n => assert.ok(own.includes(n) || said.includes(n) || own.some(o => o.includes(n)), `"${n}" in the ${p.perfume.name} explanation`));
      assert.ok(own.some(n => line.includes(n)), `the ${p.perfume.name} explanation names at least one of its notes`);
    });
  }
});

test("different memories lead to meaningfully different recommendations", { timeout: 120000 }, async () => {
  const picks = Object.values(memo).map(m => m.ids);
  const unique = new Set(picks.flat());
  assert.ok(unique.size >= picks.length * 2, `${unique.size} different perfumes across ${picks.length} memories`);
});
