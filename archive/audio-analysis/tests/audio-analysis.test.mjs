// Archived tests for the retired audio analyzer (archive/audio-analysis/). Not part of
// npm test. Run on purpose with:   node --test archive/audio-analysis/tests/
// They use synthetic audio generated here, never third-party recordings.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeSong } from "../analyze-song.js";
import { extractFeatures } from "../audio-features.js";
import { createAppEngine } from "../../../js/engine/app-adapter.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../../../data/${f}`, import.meta.url), "utf8"));
const perfumes = J("perfumes.json");
const { anchors } = J("semantic-anchors.json");
const eng = createAppEngine({ perfumes, fragrancesDoc: J("fragrances.json"), vocab: J("vocabulary.v1.json"), embeddings: J("scent-embeddings.json") });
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

