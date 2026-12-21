// "What does this song make you feel?" (UX.C): the twelve fixed feelings, their mapping onto
// vocabulary v1, and matches built from them on the shared engine. No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FEELINGS, FEELING_IDS, feelingsReading, withFeelings } from "../js/song-feelings.js";
import { matchSong } from "../js/song-match.js";
import { buildCatalog, fromClaudeSongReading } from "../js/engine/index.js";
import { SITUATIONSHIP } from "./fixtures/analyses.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const vocab = J("vocabulary.v1.json");
const catalog = buildCatalog(J("fragrances.json"), vocab, { perfumes: J("perfumes.json") });
const top = ids => matchSong(catalog, { song: null, personal: feelingsReading(ids) }).picks.map(p => p.id);

test("the twelve approved feelings, in order", () => {
  assert.deepEqual(FEELINGS.map(f => f.label), [
    "Falling in love", "Quiet longing", "Bittersweet nostalgia", "Unrequited love", "Comfort and familiarity", "Romantic tension",
    "Heartbreak", "Moving on", "Dreaminess", "Freedom", "Sensuality", "Melancholy",
  ]);
  assert.equal(new Set(FEELING_IDS).size, 12);
});

test("every feeling maps only to vocabulary v1 emotions and narratives, and no single word decides it", () => {
  for (const f of FEELINGS) {
    for (const [k, w] of Object.entries(f.emotions)) {
      assert.ok(vocab.groups.emotional.attributes[k], `${f.label}: emotional.${k}`);
      assert.ok(w > 0 && w <= 1);
    }
    for (const k of Object.keys(f.narratives)) assert.ok(vocab.groups.narrative.attributes[k], `${f.label}: narrative.${k}`);
    assert.ok(Object.keys(f.emotions).length >= 2, `${f.label} rests on one emotion`);
  }
  const key = f => JSON.stringify([Object.entries(f.emotions).sort(), Object.entries(f.narratives).sort()]);
  assert.equal(new Set(FEELINGS.map(key)).size, 12, "two feelings map the same way");
});

test("one feeling, or several, makes a valid layer and three distinct matches", () => {
  for (const id of FEELING_IDS) assert.equal(new Set(top([id])).size, 3, id);
  assert.equal(new Set(top(["heartbreak", "moving-on", "freedom"])).size, 3);
  const r = feelingsReading(["heartbreak", "moving-on"]);
  assert.equal(r.reading, "For you, this song feels like heartbreak and moving on.");
  assert.equal(r.primary_emotion.emotion, "melancholy");
  assert.equal(fromClaudeSongReading(vocab, null, { personal: r }).kind, "song");
});

test("nothing chosen, or unknown ids, gives no layer", () => {
  assert.equal(feelingsReading([]), null);
  assert.equal(feelingsReading(["not-a-feeling"]), null);
  assert.equal(matchSong(catalog, { song: null, personal: feelingsReading([]) }), null);
});

test("different feelings lead to different perfumes", () => {
  const sets = FEELING_IDS.map(id => top([id]).join());
  assert.ok(new Set(sets).size >= 9, `only ${new Set(sets).size} different top-three sets across 12 feelings`);
  assert.notDeepEqual(top(["freedom"]), top(["melancholy"]));
});

test("feelings join the visitor's words without replacing them", () => {
  const both = withFeelings(SITUATIONSHIP, ["freedom"]);
  assert.equal(both.reading, SITUATIONSHIP.reading);
  assert.equal(both.primary_emotion.emotion, SITUATIONSHIP.primary_emotion.emotion);
  assert.ok(both.target.emotions.some(e => e.dimension === "joy"));
  assert.ok(both.target.narratives.some(n => n.narrative === "escape"));
  assert.equal(withFeelings(SITUATIONSHIP, []), SITUATIONSHIP);
  assert.deepEqual(withFeelings(null, ["comfort"]), feelingsReading(["comfort"]));
});
