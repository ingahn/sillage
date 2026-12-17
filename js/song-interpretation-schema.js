// The song interpretation schema: Sillage's original reading of one specific recording
// (a MusicBrainz recording MBID), plus a fragrance target profile in the same vocabulary
// as the perfume database. The same description gives the JSON schema sent to Claude and
// the validator run on the server, in the browser and on data/song-profiles.json.
//
// What a reading may rest on, and how each claim says so (basis):
//   metadata   facts from MusicBrainz (title, artist, release, year, length)
//   editorial  widely documented knowledge about the song, as the interpreter knows it
//   inferred   the interpreter's own reading of what the song implies
// Nothing here comes from audio (Sillage never processes any) or from lyrics (Sillage
// has no licensed lyrics source). Unknowns stay unknown: a claim the interpreter can't
// support is marked known: false and carries no weight.
import { EMOTIONS, TEXTURES, ATMOSPHERES, ACCORDS } from "./scent-scales.js";
import { SENSORY_TARGETS, RELATIONS, str, num, bool, oneOf, list, obj, dedupe, checkSpec, toJsonSchema } from "./memory-analysis-schema.js";

export const SCHEMA_VERSION = 1;
export const INTERPRETATION_VERSION = "song-reading/1";
export const SONG_STATUSES = ["interpreted", "insufficient_knowledge"];
export const SONG_BASES = ["metadata", "editorial", "inferred"];
export const KNOWLEDGE_LEVELS = ["well_known", "partial", "unfamiliar"];
// The narrative archetypes of the fragrance vocabulary (data/vocabulary.v1.json, checked by a test)
export const NARRATIVES = ["first-love", "heartbreak", "homecoming", "childhood", "coming-of-age", "reinvention", "escape", "celebration", "seduction", "ritual", "secret", "farewell", "adventure", "sanctuary", "rebellion", "daydream"];

// No claim may sit above these, whatever the interpreter says: a model's confidence is
// not evidence. A partly known song is capped lower still.
export const CONFIDENCE_CAPS = {
  well_known: { metadata: 1, editorial: .9, inferred: .75 },
  partial: { metadata: 1, editorial: .6, inferred: .55 },
  unfamiliar: { metadata: 1, editorial: 0, inferred: 0 },
};

const basis = oneOf(SONG_BASES, "metadata: stated in the MusicBrainz facts you were given. editorial: widely documented about this recording. inferred: your own interpretation.");
const confidence = num("How sure you are. Documented facts about a well known recording are usually 0.8 or more. Interpretations rarely deserve more than 0.7.");
const claim = description => obj({
  known: bool("true only if you can describe this for this specific recording without guessing."),
  description: str(240, "The description, or an empty string when known is false."),
  basis, confidence,
}, description);
const targetItem = (key, values) => obj({
  [key]: oneOf(values, "A term from the standard vocabulary."),
  weight: num("How strongly the fragrance should carry this, for this song as a whole."),
  basis, confidence,
  reason: str(200, "Which part of your reading this comes from, in a short phrase. Never quote lyrics."),
});
const avoidItem = (key, values) => obj({
  [key]: oneOf(values, "A term from the standard vocabulary."),
  severity: num("How badly this would clash with the song."),
  reason: str(200, "Why it would clash, in a short phrase."),
});

export const SONG_SPEC = obj({
  status: oneOf(SONG_STATUSES, "interpreted when you know this specific recording well enough to read it. insufficient_knowledge when you do not (an obscure, very new or unfamiliar song), or when you would have to guess."),
  status_reason: str(240, "One short sentence explaining the status."),
  knowledge: obj({
    level: oneOf(KNOWLEDGE_LEVELS, "well_known: you know this recording itself. partial: you know of it but not well. unfamiliar: you do not know it."),
    note: str(240, "What you do and do not know about this recording."),
  }),
  identity: str(200, "The song's central emotional identity in one sentence. Specific to this song, not its genre."),
  interpretation: str(420, "Two or three sentences of original, editorial interpretation of the song's world. Your own words. No lyrics, no quotations, no claim of having listened."),
  primary_emotion: obj({
    emotion: oneOf(EMOTIONS, "Closest standard emotion term."),
    description: str(240, "The emotional experience in plain words, nuance included."),
    basis, confidence,
  }),
  secondary_emotions: list(obj({
    emotion: oneOf(EMOTIONS, "Closest standard emotion term."),
    description: str(200, "How it shows up."),
    relation: oneOf(RELATIONS, "How it sits next to the primary emotion."),
    basis, confidence,
  }), 5, "Other emotions, including mixed or contradictory ones."),
  intensity: obj({ value: num("Emotional intensity."), description: str(200, "Why."), confidence }),
  contradictions: list(obj({ description: str(200, "Two things the song holds at once."), basis, confidence }), 3, "Emotional contradictions."),
  themes: list(obj({ theme: str(80, "Short theme name."), description: str(200, "How it shows up, in your words."), basis, confidence }), 5, "Narrative themes."),
  interpersonal: claim("Who the song is addressed to or about, and the dynamic between them."),
  progression: claim("How the song moves emotionally from start to end, only if reliably known."),
  atmosphere: claim("The world the song creates: place, light, time of day, air."),
  sonic: obj({
    texture: claim("The sound's texture, only if reliably documented."),
    instrumentation: claim("Instruments, only if reliably documented. Never guess."),
    vocals: claim("Vocal character, only if reliably documented."),
  }),
  associations: obj({
    artistic: list(str(120, "An artistic association: a film mood, a painting style, an era."), 4, ""),
    sensory: list(str(120, "A sensory association: a temperature, a material, a light."), 5, ""),
    fragrance: list(str(120, "A fragrance association: an accord or a feeling of scent."), 4, ""),
  }),
  unknowns: list(str(160, "Something about this recording you do not know and did not guess."), 6, "What you left unknown."),
  target: obj({
    emotions: list(targetItem("dimension", EMOTIONS), 6, "Emotions the fragrance should evoke."),
    narratives: list(targetItem("narrative", NARRATIVES), 3, "Narrative archetypes the song carries, if any."),
    textures: list(targetItem("dimension", TEXTURES), 6, "Olfactory textures."),
    atmospheres: list(targetItem("dimension", ATMOSPHERES), 4, "Atmospheres."),
    sensory: list(obj({
      dimension: oneOf(SENSORY_TARGETS, "Sensory scale."),
      value: num("Where on the spectrum the fragrance should sit."),
      basis, confidence,
      reason: str(200, "Which part of your reading this comes from."),
    }), 7, "Sensory spectrum targets."),
    accords: list(targetItem("accord", ACCORDS), 6, "Accords that would suit the song."),
  }, "The fragrance target profile."),
  avoid: obj({
    emotions: list(avoidItem("dimension", EMOTIONS), 4, ""),
    textures: list(avoidItem("dimension", TEXTURES), 4, ""),
    atmospheres: list(avoidItem("dimension", ATMOSPHERES), 4, ""),
    sensory: list(obj({
      dimension: oneOf(SENSORY_TARGETS, "Sensory scale."),
      direction: oneOf(["high", "low"], "Which end of the scale would clash."),
      severity: num("How badly it would clash."),
      reason: str(200, "Why."),
    }), 4, ""),
    accords: list(avoidItem("accord", ACCORDS), 5, ""),
  }, "Fragrance characteristics that would contradict the song."),
});

export const songJsonSchema = () => toJsonSchema(SONG_SPEC);

// Quoted passages longer than this many words are removed from every text field: a
// reading describes a song in its own words and never reproduces lyrics.
export const MAX_QUOTED_WORDS = 5;
// Double quotes and guillemets only: single quotes are too often apostrophes
const QUOTED = /["“”«»]([^"“”«»]{1,600})["“”«»]/g;
export function stripLongQuotes(text) {
  return text.replace(QUOTED, (m, a) => (a.trim().split(/\s+/).length > MAX_QUOTED_WORDS ? "[quotation removed]" : m)).replace(/\s+/g, " ").trim();
}
function scrubStrings(value) {
  if (typeof value === "string") return stripLongQuotes(value);
  if (Array.isArray(value)) return value.map(scrubStrings);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubStrings(v)]));
  return value;
}

// Cap every confidence by basis and knowledge level, walking the whole reading
function capConfidence(value, caps) {
  if (Array.isArray(value)) return value.map(v => capConfidence(v, caps));
  if (!value || typeof value !== "object") return value;
  const out = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, capConfidence(v, caps)]));
  if (typeof out.confidence === "number" && out.basis in caps) out.confidence = Math.min(out.confidence, caps[out.basis]);
  return out;
}

export const MIN_CONFIDENCE = .2;

export function validateSongReading(raw) {
  const res = checkSpec(SONG_SPEC, raw, "reading");
  if (!res.ok) return res;
  const warnings = res.warnings;
  let value = scrubStrings(res.value);
  if (JSON.stringify(value) !== JSON.stringify(res.value)) warnings.push("removed a long quotation");

  // An interpreter that does not know the recording cannot interpret it
  if (value.knowledge.level === "unfamiliar" && value.status === "interpreted") {
    value.status = "insufficient_knowledge";
    warnings.push("unfamiliar recording: status set to insufficient_knowledge");
  }
  value = capConfidence(value, CONFIDENCE_CAPS[value.knowledge.level]);
  // An unknown claim carries no description and no weight
  for (const c of [value.interpersonal, value.progression, value.atmosphere, value.sonic.texture, value.sonic.instrumentation, value.sonic.vocals]) {
    if (!c.known) { c.description = ""; c.confidence = 0; }
  }

  const t = value.target, a = value.avoid;
  const strength = x => x.weight * x.confidence;
  t.emotions = dedupe(t.emotions, "dimension", strength);
  t.narratives = dedupe(t.narratives, "narrative", strength);
  t.textures = dedupe(t.textures, "dimension", strength);
  t.atmospheres = dedupe(t.atmospheres, "dimension", strength);
  t.sensory = dedupe(t.sensory, "dimension", x => x.confidence);
  t.accords = dedupe(t.accords, "accord", strength);
  for (const k of ["emotions", "textures", "atmospheres", "sensory"]) a[k] = dedupe(a[k], "dimension", x => x.severity);
  a.accords = dedupe(a.accords, "accord", x => x.severity);

  if (value.status === "interpreted") {
    const usable = [...t.emotions, ...t.narratives, ...t.textures, ...t.atmospheres, ...t.sensory, ...t.accords].filter(x => x.confidence >= MIN_CONFIDENCE);
    if (!usable.length) return { ok: false, errors: ["reading has no usable target dimensions"], warnings };
  }
  return { ok: true, value, warnings };
}

// Is the sound of this recording described well enough to lead a reading?
export const sonicKnown = r => !!r && ["texture", "instrumentation", "vocals"].some(k => r.sonic[k].known && r.sonic[k].confidence >= .4);
