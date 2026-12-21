// Song reading version 2 (UX.C): the ten emotional poles, documented lyrical themes and the
// emotional contrast, and how the poles reach the shared engine. No network, no paid calls.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { validateSongReading, upgradeReading, POLE_IDS, SCHEMA_VERSION, INTERPRETATION_VERSION, songJsonSchema } from "../js/song-interpretation-schema.js";
import { POLE_MAP, fromClaudeSongReading } from "../js/engine/target.js";
import { checkLibrary } from "../js/song-library.js";
import { matchSong } from "../js/song-match.js";
import { buildCatalog } from "../js/engine/index.js";
import { SONG_SYSTEM_PROMPT } from "../server/music/prompt.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url), "utf8"));
const vocab = J("vocabulary.v1.json");
const catalog = buildCatalog(J("fragrances.json"), vocab, { perfumes: J("perfumes.json") });
const libraryDoc = J("song-profiles.json");
const base = libraryDoc.profiles.find(p => p.title === "No Surprises").reading;
const pole = (id, value, confidence = .7) => ({ pole: id, value, basis: "inferred", confidence, reason: "test" });
const v2 = extra => validateSongReading({ ...base, ...extra }).value;

test("the reader is on version 2, and the schema sent to the reader carries the new fields", () => {
  assert.equal(SCHEMA_VERSION, 2);
  assert.equal(INTERPRETATION_VERSION, "song-reading/2");
  const props = songJsonSchema().properties;
  for (const k of ["poles", "lyrical_themes", "emotional_contrast"]) assert.ok(props[k], k);
  assert.deepEqual(props.poles.items.properties.pole.enum, POLE_IDS);
});

test("every pole maps to attributes that exist in vocabulary v1", () => {
  assert.deepEqual(Object.keys(POLE_MAP).sort(), [...POLE_IDS].sort());
  for (const [id, m] of Object.entries(POLE_MAP)) {
    for (const [g, k] of [...(m.scale || []), ...(m.low || []), ...(m.high || [])]) {
      assert.ok(vocab.groups[g]?.attributes?.[k], `${id}: ${g}.${k} is not in vocabulary v1`);
    }
  }
});

test("version 1 library readings keep working and score exactly as before", () => {
  assert.deepEqual(checkLibrary(libraryDoc), []);
  const v = validateSongReading(base);
  assert.ok(v.ok);
  assert.deepEqual(v.value.poles, []);
  assert.deepEqual(v.value.lyrical_themes, []);
  assert.equal(v.value.emotional_contrast.known, false);
  assert.deepEqual(fromClaudeSongReading(vocab, v.value), fromClaudeSongReading(vocab, base));
  assert.deepEqual(upgradeReading(upgradeReading(base)), upgradeReading(base));
});

test("lyrical themes are kept only when widely documented", () => {
  const r = validateSongReading({ ...base, lyrical_themes: [
    { theme: "quiet despair", description: "A wish for a calm life that reads as defeat.", basis: "editorial", confidence: .7 },
    { theme: "guessed", description: "Guessed from the title.", basis: "inferred", confidence: .5 },
    { theme: "facts", description: "Not a lyrical theme.", basis: "metadata", confidence: .9 },
  ] });
  assert.ok(r.ok);
  assert.deepEqual(r.value.lyrical_themes.map(t => t.theme), ["quiet despair"]);
  assert.ok(r.warnings.some(w => /lyrical themes/.test(w)));
});

test("a long quotation in a lyrical theme is removed", () => {
  const r = validateSongReading({ ...base, lyrical_themes: [
    { theme: "a quote", description: "It says \"one two three four five six seven words\" in the chorus.", basis: "editorial", confidence: .7 },
  ] });
  assert.match(r.value.lyrical_themes[0].description, /\[quotation removed\]/);
});

test("an unknown emotional contrast carries nothing", () => {
  const r = v2({ emotional_contrast: { known: false, surface: "bright", undercurrent: "sad", basis: "editorial", confidence: .8 } });
  assert.deepEqual(r.emotional_contrast, { known: false, surface: "", undercurrent: "", basis: "editorial", confidence: 0 });
  const k = v2({ emotional_contrast: { known: true, surface: "a lullaby", undercurrent: "quiet dread", basis: "editorial", confidence: .7 } });
  assert.equal(k.emotional_contrast.undercurrent, "quiet dread");
});

test("an unfamiliar song can't place poles", () => {
  const r = validateSongReading({ ...base, knowledge: { level: "unfamiliar", note: "" }, poles: [pole("brightness-melancholy", .9, .8)] });
  assert.equal(r.value.status, "insufficient_knowledge");
  assert.equal(r.value.poles[0].confidence, 0);
});

test("a pole sets its sensory scale, and a clear lean adds its side's attributes", () => {
  // An empty target, so only the pole speaks (the engine averages values for an attribute
  // the reading already names, so a pole there raises confidence rather than the value)
  const empty = { emotions: [], narratives: [], textures: [], atmospheres: [], sensory: [], accords: [] };
  const sad = fromClaudeSongReading(vocab, v2({ target: empty, poles: [pole("brightness-melancholy", .9)] }));
  const glad = fromClaudeSongReading(vocab, v2({ target: empty, poles: [pole("brightness-melancholy", .1)] }));
  assert.ok(sad.groups.dimensions.brightness < glad.groups.dimensions.brightness);
  assert.ok((sad.groups.emotional.melancholy ?? 0) > (glad.groups.emotional.melancholy ?? 0));
  assert.ok((glad.groups.emotional.joy ?? 0) > (sad.groups.emotional.joy ?? 0));
  // Barely leaning: the scale moves, no side attribute is added
  const none = fromClaudeSongReading(vocab, { ...upgradeReading(base), target: { emotions: [], narratives: [], textures: [], atmospheres: [], sensory: [], accords: [] }, poles: [pole("innocence-sensuality", .55)] });
  assert.equal(none.groups.emotional.sensuality ?? null, null);
  assert.equal(none.groups.narrative.seduction ?? null, null);
});

test("a song placed only by its poles still gets three matches", () => {
  const empty = { emotions: [], narratives: [], textures: [], atmospheres: [], sensory: [], accords: [] };
  const r = validateSongReading({ ...base, target: empty, poles: [pole("warmth-coolness", .2), pole("innocence-sensuality", .9), pole("comfort-tension", .8), pole("brightness-melancholy", .7)] });
  assert.ok(r.ok, r.errors?.join());
  const m = matchSong(catalog, { song: r.value });
  assert.equal(new Set(m.picks.map(p => p.id)).size, 3);
});

test("opposite poles lead to different perfumes", () => {
  const empty = { emotions: [], narratives: [], textures: [], atmospheres: [], sensory: [], accords: [] };
  const at = vs => matchSong(catalog, { song: validateSongReading({ ...base, target: empty, poles: POLE_IDS.map((id, i) => pole(id, vs[i])) }).value }).picks.map(p => p.id);
  const one = at([.1, .2, .2, .2, .2, .2, .2, .2, .2, .2]);
  const other = at([.9, .8, .8, .8, .8, .8, .8, .8, .8, .8]);
  assert.notDeepEqual(one, other);
  assert.equal(one.filter(id => other.includes(id)).length < 2, true);
});

test("the reader is told about lyrics honestly", () => {
  assert.match(SONG_SYSTEM_PROMPT, /widely documented/);
  assert.match(SONG_SYSTEM_PROMPT, /Never quote, reproduce, paraphrase line by line, reconstruct or invent lyrics/);
  assert.match(SONG_SYSTEM_PROMPT, /or to have read its lyrics/);
  assert.match(SONG_SYSTEM_PROMPT, /No single word decides a perfume/);
  for (const id of POLE_IDS) assert.ok(SONG_SYSTEM_PROMPT.includes(id.replace("-", " to ")), id);
});

test("picks 2 and 3 are strong overall matches, not one-channel outliers", () => {
  for (const p of J("song-profiles.json").profiles) {
    const r = matchSong(catalog, { song: p.reading });
    const top = r.candidates[0].final;
    const taken = new Set([r.picks[0].id]);
    for (const pick of r.picks.slice(1)) {
      // When nothing else clears the floor, the strongest remaining perfume is taken instead
      const next = r.candidates.find(c => !taken.has(c.id));
      assert.ok(pick.final >= .8 * top - 1e-9 || (pick.belowFloor && pick.id === next.id), `${p.title}: ${pick.id} scores ${pick.final} against a top of ${top}`);
      taken.add(pick.id);
    }
  }
});
