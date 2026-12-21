// Guards for the Dec 20, 2026 quiz content changes (docs/QUIZ.md): the 6 p.m. evening
// question (Q6), the wider occasions (Q12) and the projection question (Q14). They also
// check that the quiz still gives three distinct, varied matches. No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { QUESTIONS, buildAnswers } from "../js/quiz.js";
import { findMatches } from "../js/matcher.js";

const perfumes = (j => Array.isArray(j) ? j : j.perfumes)(JSON.parse(fs.readFileSync(new URL("../data/perfumes.json", import.meta.url), "utf8")));
const TALLY_KEYS = ["fresh", "floral", "sweet", "woody", "warm-spicy", "clean", "cozy", "playful", "elegant", "bold", "sexy",
  "spring", "summer", "fall", "winter", "everyday", "work", "date", "event"];
const STYLES = ["fresh", "floral", "sweet", "woody", "warm-spicy"];
const OCCASIONS = ["everyday", "work", "date", "event"];
const byId = id => QUESTIONS.find(q => q.id === id);

test("the quiz still has 17 questions, with the evening question sixth and projection fourteenth", () => {
  assert.equal(QUESTIONS.length, 17);
  assert.equal(QUESTIONS[5].id, "evening");
  assert.equal(QUESTIONS[11].id, "occasion");
  assert.equal(QUESTIONS[13].id, "strength");
  assert.equal(byId("job"), undefined);
});

test("Q6 asks about the evening, with the six approved answers", () => {
  const q = byId("evening");
  assert.equal(q.question, "It's 6 p.m. and the entire evening is yours. Where do you disappear to?");
  assert.deepEqual(q.options.map(o => o.label), [
    "A quiet bookstore, browsing until closing.",
    "An intimate wine bar with someone I love.",
    "A botanical garden just before sunset.",
    "A little bakery or café with something sweet.",
    "The beach, watching the light disappear.",
    "A crowded dance floor where I can forget everything.",
  ]);
  assert.equal(q.photo, null, "no photo, so no single scene favors one answer");
});

test("each Q6 answer nudges a style and a vibe, modestly, and no two point the same way", () => {
  const q = byId("evening");
  for (const o of q.options) {
    const keys = Object.keys(o.adds);
    keys.forEach(k => assert.ok(TALLY_KEYS.includes(k), `${o.label}: "${k}" is not a quiz tally`));
    assert.ok(keys.some(k => STYLES.includes(k)), `${o.label}: should nudge a style`);
    assert.ok(keys.length >= 2, `${o.label}: should not rest on one word`);
    const total = Object.values(o.adds).reduce((a, b) => a + b, 0);
    assert.ok(total >= 3 && total <= 5, `${o.label}: adds ${total}, keep it in line with the other scene questions`);
  }
  const key = o => JSON.stringify(Object.entries(o.adds).sort());
  assert.equal(new Set(q.options.map(key)).size, q.options.length);
});

test("Q12 covers everyday, romance, nightlife, quiet evenings, special occasions and wearing it for yourself", () => {
  const q = byId("occasion");
  const labels = q.options.map(o => o.label.toLowerCase());
  for (const want of [/class|pen/, /date/, /night out/, /quiet evening/, /wedding/, /for me/]) {
    assert.ok(labels.some(l => want.test(l)), `no answer for ${want}`);
  }
  // Every answer still decides an occasion the matcher scores, and every occasion is reachable
  const reached = new Set();
  for (const o of q.options) {
    const occ = Object.entries(o.adds).filter(([k]) => OCCASIONS.includes(k));
    assert.ok(occ.length, `${o.label}: sets no occasion`);
    assert.equal(occ.reduce((a, [, v]) => a + v, 0), 4, `${o.label}: occasion weight should stay 4`);
    occ.forEach(([k]) => reached.add(k));
  }
  assert.deepEqual([...reached].sort(), [...OCCASIONS].sort());
});

test("Q14 asks about projection, in order from closest to farthest, using the matcher's strength levels", () => {
  const q = byId("strength");
  assert.equal(q.question, "How much space do you want your fragrance to take up?");
  assert.equal(q.sets, "strength");
  assert.deepEqual(q.options.map(o => o.value), ["light", "moderate", "strong", "strong"]);
  assert.deepEqual(q.options.map(o => o.label), [
    "Something intimate that stays close to my skin.",
    "Something noticeable when someone comes closer.",
    "Something that leaves a beautiful trail.",
    "Something people remember even after I've left.",
  ]);
});

// A fixed, repeatable spread of quiz takers: one answer index per single question
function takers(n) {
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => Object.fromEntries(QUESTIONS.map(q =>
    [q.id, q.multi ? [] : Math.floor(rand() * q.options.length)])));
}
const top3 = picks => findMatches(perfumes, buildAnswers(picks).answers, 3);

test("every quiz taker still gets three distinct matches", () => {
  for (const picks of takers(200)) {
    const m = top3(picks);
    assert.equal(m.length, 3);
    assert.equal(new Set(m.map(x => x.perfume.id)).size, 3);
  }
});

test("matches stay varied across quiz takers", () => {
  const firsts = new Set(), all = new Set();
  for (const picks of takers(200)) {
    const m = top3(picks);
    firsts.add(m[0].perfume.id);
    m.forEach(x => all.add(x.perfume.id));
  }
  assert.ok(firsts.size >= 15, `only ${firsts.size} different top matches across 200 takers`);
  assert.ok(all.size >= 30, `only ${all.size} different perfumes shown across 200 takers`);
});

test("the projection answer moves the matches toward that strength", () => {
  const LEVEL = { light: 0, moderate: 1, strong: 2 };
  let closer = 0, farther = 0;
  for (const picks of takers(60)) {
    const avg = i => {
      const m = top3({ ...picks, strength: i });
      return m.reduce((a, x) => a + LEVEL[x.perfume.strength], 0) / m.length;
    };
    const close = avg(0), trail = avg(3);
    if (close < trail) closer++;
    if (close > trail) farther++;
  }
  assert.ok(closer > farther * 3, `close-to-skin picks were lighter only ${closer} times, heavier ${farther} times`);
});

test("the evening answer moves the matches at least as much as the question it replaced", () => {
  // One answer out of 17 won't move every taker's top three, so measure the average.
  // The old high school job question averaged 2.57 different top-three sets per taker
  // across its six answers; the evening question measured 2.73 when it was written.
  const q = byId("evening");
  const people = takers(300);
  const avg = people.reduce((sum, picks) =>
    sum + new Set(q.options.map((_, i) => top3({ ...picks, evening: i }).map(x => x.perfume.id).join())).size, 0) / people.length;
  assert.ok(avg >= 2.57, `the evening answers average only ${avg.toFixed(2)} different top-three sets per taker`);
});
