// Tests for the on-device memory and song analyzers, scored by the shared engine
// (js/engine/ through js/engine/app-adapter.js, as on the site), run against the real
// perfume data and the real embedding model (downloaded on first run).   npm test
// Until Phase C of the Dec 16 2026 reconciliation these ran on the retired js/scent-engine.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeMemory } from "../js/analyze-memory.js";
import { analyzeSong } from "../js/analyze-song.js";
import { extractFeatures } from "../js/audio-features.js";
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

// A synthetic 30 second "song": a chord, a kick on every beat, optional noise
function synth({ bpm, chord, kick = .8, noise = 0 }) {
  const sr = 22050, x = new Float32Array(sr * 30), beat = 60 / bpm;
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < x.length; i++) {
    const t = i / sr, ph = t % beat;
    let v = chord.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t) + .3 * Math.sin(4 * Math.PI * f * t), 0) * .08;
    v += kick * Math.exp(-ph * 25) * Math.sin(2 * Math.PI * 55 * ph);
    v += noise * (rand() * 2 - 1) * Math.exp(-ph * 10);
    x[i] = v;
  }
  return extractFeatures(x, sr);
}
const C_MAJOR = [261.6, 329.6, 392.0], A_MINOR = [220.0, 261.6, 329.6];
const GENRE_MAX = .03; // the most genre may ever move a song's score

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

/* ---------- Songs ---------- */

const song = (title, genre = "Pop", extra = {}) => ({ title, artist: "Test Artist", album: "", genre, year: "2021", ...extra });

test("two songs in the same genre with opposite moods get different profiles and picks", { timeout: 120000 }, async () => {
  const up = await analyzeSong(song("Untitled A"), synth({ bpm: 128, chord: C_MAJOR, noise: .2 }), anchors);
  const down = await analyzeSong(song("Untitled B"), synth({ bpm: 70, chord: A_MINOR, kick: .3 }), anchors);
  assert.ok(up.reading.valence > down.reading.valence && up.reading.arousal > down.reading.arousal);
  assert.ok(up.profile.emotions.joy > down.profile.emotions.joy);
  assert.ok(down.profile.emotions.melancholy > up.profile.emotions.melancholy);
  const ru = eng.recommend("song", up).picks.map(p => p.id), rd = eng.recommend("song", down).picks.map(p => p.id);
  assert.ok(shared(ru, rd) <= 1, `picks should differ: ${ru} / ${rd}`);
});

test("genre never moves a score by more than 3%", { timeout: 120000 }, async () => {
  const f = synth({ bpm: 100, chord: C_MAJOR });
  const withGenre = eng.recommend("song", await analyzeSong(song("Untitled C", "Hip-Hop/Rap"), f, anchors));
  const without = eng.recommend("song", await analyzeSong(song("Untitled C", ""), f, anchors));
  const before = Object.fromEntries(without.candidates.map(c => [c.id, c.initial]));
  assert.equal(withGenre.useGenre, false, "the shared engine does not rank on genre at all");
  withGenre.candidates.filter(c => before[c.id] !== undefined).forEach(c => assert.ok(Math.abs(c.initial - before[c.id]) <= GENRE_MAX + 1e-9));
});

test("an instrumental track says what it can't know and still matches", { timeout: 120000 }, async () => {
  const a = await analyzeSong(song("Track 3", "Classical"), synth({ bpm: 66, chord: C_MAJOR, kick: .1 }), anchors);
  assert.ok(a.instrumentalHint);
  assert.ok(a.missing.some(m => m.startsWith("lyrics")), "lyrics are reported missing, not invented");
  assert.equal(a.profile.confidence.semantic, 0, "a placeholder title carries no meaning");
  assert.equal(eng.recommend("song", a).picks.length, 3);
});

test("a song with no preview redistributes its weights instead of guessing", { timeout: 120000 }, async () => {
  const a = await analyzeSong(song("Midnight Rain"), null, anchors);
  assert.ok(a.missing.some(m => m.startsWith("the audio preview")));
  const r = eng.recommend("song", a);
  assert.equal(r.weights.sensory, 0);
  // The engine rounds each group weight to 3 decimals, so the sum may be off by a few thousandths
  assert.ok(Math.abs(Object.values(r.weights).reduce((x, y) => x + y, 0) - 1) < .005);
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
