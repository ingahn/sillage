// Match percentages on Music match (UX.C): computed from the engine's absolute score for
// each perfume, never the leader-relative score and never rescaled. No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildCatalog, matchPercent } from "../js/engine/index.js";
import { matchSong } from "../js/song-match.js";
import { feelingsReading } from "../js/song-feelings.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const catalog = buildCatalog(J("fragrances.json"), J("vocabulary.v1.json"), { perfumes: J("perfumes.json") });
const songs = J("song-profiles.json").profiles;

test("a percentage is the absolute score as a whole number, kept between 0 and 100", () => {
  assert.equal(matchPercent(.734), 73);
  assert.equal(matchPercent(.735), 74);
  assert.equal(matchPercent(-.2), 0);
  assert.equal(matchPercent(1.3), 100);
  assert.equal(matchPercent(undefined), 0);
});

test("each pick's percentage comes from its own absolute engine score", () => {
  for (const s of songs) {
    const m = matchSong(catalog, { song: s.reading });
    for (const p of m.picks) {
      const c = m.candidates.find(x => x.id === p.id);
      assert.equal(p.absolute, c.initial, `${s.title}: ${p.id}`);
      assert.equal(p.percent, matchPercent(c.initial), `${s.title}: ${p.id}`);
    }
  }
});

test("the top pick is not given 100 just for leading", () => {
  const tops = songs.map(s => matchSong(catalog, { song: s.reading }).picks[0]);
  assert.ok(tops.every(p => p.final === 1), "the relative score still makes every leader 1");
  assert.ok(tops.filter(p => p.percent < 100).length === tops.length, "a library song's leader shows 100%");
  // Modest, honest numbers: library songs land in the middle of the range
  assert.ok(tops.every(p => p.percent >= 30 && p.percent <= 95), tops.map(p => p.percent).join());
});

test("the same reading always gives the same percentages", () => {
  const a = matchSong(catalog, { song: songs[0].reading }).picks.map(p => p.percent);
  const b = matchSong(catalog, { song: songs[0].reading }).picks.map(p => p.percent);
  assert.deepEqual(a, b);
});

test("feelings-only readings are scored the same way", () => {
  const m = matchSong(catalog, { personal: feelingsReading(["quiet-longing"]) });
  for (const p of m.picks) assert.equal(p.percent, matchPercent(m.candidates.find(c => c.id === p.id).initial));
});
