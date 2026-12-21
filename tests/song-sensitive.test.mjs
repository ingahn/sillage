// Sensitive subjects (suicide, self-harm, addiction, abuse, violence) are never used to
// explain a perfume, and the reader is asked for short contrast phrases and themes that
// read after "a song about". No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { isSensitive } from "../js/song-interpretation-schema.js";
import { SONG_SYSTEM_PROMPT } from "../server/music/prompt.js";

test("flags themes about suicide, self-harm, addiction, abuse and violence", () => {
  for (const t of ["pain and self-harm", "Suicidal undertone", "self-inflicted pain", "addiction and numbness",
    "an overdose", "a sedated longing for an ending", "a wish to end it all", "domestic abuse", "a murder ballad", "wanting to die"])
    assert.ok(isSensitive(t), t);
});

test("leaves ordinary heartbreak, longing and darkness alone", () => {
  for (const t of ["the end of winter", "feeling like a burden", "heartbreak watched from the corner of a club", "what one has become",
    "hollow achievement", "doubting lasting love", "a farewell to a lover", "grief after a breakup", "the ending of a summer romance", "", null])
    assert.ok(!isSensitive(t), String(t));
});

test("no library song loses its themes to a false alarm", () => {
  const lib = JSON.parse(fs.readFileSync(new URL("../data/song-profiles.json", import.meta.url), "utf8"));
  for (const p of lib.profiles) for (const t of p.reading.themes || []) assert.ok(!isSensitive(t.theme), `${p.title}: ${t.theme}`);
});

test("the reader is asked for short contrast phrases, themes that follow \"a song about\", and care with sensitive subjects", () => {
  assert.match(SONG_SYSTEM_PROMPT, /ten words or fewer, not a sentence/);
  assert.match(SONG_SYSTEM_PROMPT, /reads naturally after "a song about"/);
  assert.match(SONG_SYSTEM_PROMPT, /suicide, self-harm, addiction, abuse or violence/);
  assert.match(SONG_SYSTEM_PROMPT, /never in graphic detail/);
});
