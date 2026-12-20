// Guards for the playlist question's song list (js/quiz-songs.js), so a refresh of the
// songs keeps the scoring rules: modest, distinct, never touching likes or dislikes.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { PLAYLIST_SONGS, PLAYLIST_NONE } from "../js/quiz-songs.js";
import { QUESTIONS, buildAnswers } from "../js/quiz.js";
import { findMatches, hasGroup } from "../js/matcher.js";

const TALLY_KEYS = ["fresh", "floral", "sweet", "woody", "warm-spicy", "clean", "cozy", "playful", "elegant", "bold", "sexy",
  "spring", "summer", "fall", "winter", "everyday", "work", "date", "event"];
const playlist = QUESTIONS.find(q => q.id === "playlist");
const perfumes = (j => Array.isArray(j) ? j : j.perfumes)(JSON.parse(fs.readFileSync(new URL("../data/perfumes.json", import.meta.url), "utf8")));

test("the playlist question is built from the song list, with the neutral option last", () => {
  assert.equal(playlist.question, "You're making a playlist for your crush. Which song goes first?");
  assert.equal(playlist.options.length, PLAYLIST_SONGS.length + 1);
  PLAYLIST_SONGS.forEach((s, i) => assert.equal(playlist.options[i].label, `"${s.title}" by ${s.artist}`));
  assert.equal(playlist.options.at(-1).label, PLAYLIST_NONE.label);
  assert.deepEqual(playlist.options.at(-1).adds, {});
});

test("each song only nudges quiz tallies, by a modest amount", () => {
  for (const s of PLAYLIST_SONGS) {
    for (const [k, v] of Object.entries(s.adds)) {
      assert.ok(TALLY_KEYS.includes(k), `${s.title}: "${k}" is not a quiz tally`);
      assert.ok(Number.isInteger(v) && v > 0 && v <= 2, `${s.title}: ${k}=${v} should be 1 or 2`);
    }
    const total = Object.values(s.adds).reduce((a, b) => a + b, 0);
    assert.ok(total >= 3 && total <= 4, `${s.title}: adds ${total} points, keep it to 3 or 4`);
  }
});

test("no two songs point the same way", () => {
  const key = s => JSON.stringify(Object.entries(s.adds).sort());
  assert.equal(new Set(PLAYLIST_SONGS.map(key)).size, PLAYLIST_SONGS.length);
});

test("a song never sets loved or disliked notes", () => {
  const picks = Object.fromEntries(QUESTIONS.filter(q => !q.multi).map(q => [q.id, 0]));
  for (let o = 0; o < playlist.options.length; o++) {
    const { answers } = buildAnswers({ ...picks, playlist: o });
    assert.deepEqual(answers.likes, []);
    assert.deepEqual(answers.dislikes, []);
  }
});

test("explicit dislikes still filter out notes a song leans toward", () => {
  const dislikesQ = QUESTIONS.find(q => q.id === "dislikes");
  const idx = v => dislikesQ.options.findIndex(o => o.value === v);
  const crush = PLAYLIST_SONGS.findIndex(s => s.title === "Crush");
  const picks = Object.fromEntries(QUESTIONS.filter(q => !q.multi).map(q => [q.id, 0]));
  const disliked = ["smoky", "leather", "tobacco", "woody"];
  const { answers } = buildAnswers({ ...picks, playlist: crush, dislikes: disliked.map(idx) });
  const top = findMatches(perfumes, answers);
  assert.equal(top.length, 3);
  for (const m of top) for (const k of disliked) assert.ok(!hasGroup(m.perfume, k), `${m.perfume.id} has ${k}`);
});
