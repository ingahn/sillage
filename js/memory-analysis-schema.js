// The memory analysis schema: one description that produces both the JSON schema sent
// to Claude (structured outputs) and the validator that checks every analysis before
// it is used. The server validates what Claude returns, and the browser validates
// again what the server sends, so a malformed or tampered analysis never reaches scoring.
//
// The analysis is an interpretation of the memory plus a fragrance TARGET PROFILE on
// Sillage's standard scales (js/scent-scales.js). It never names or selects a perfume:
// there is no field for one, and unknown fields are dropped.
import { EMOTIONS, SENSORY, TEXTURES, ATMOSPHERES, ACCORDS } from "./scent-scales.js";

// Sensory scales a memory can target. projection only describes perfumes.
export const SENSORY_TARGETS = SENSORY.filter(k => k !== "projection");

export const STATUSES = ["analyzed", "not_a_memory", "too_vague"];
export const BASES = ["explicit", "inferred"];
export const DETAIL_ROLES = ["central", "atmospheric", "setting_or_destination", "incidental", "negated", "figurative", "hypothetical"];
export const RELATIONS = ["complements", "contrasts", "contradicts"];
export const SETTING_ROLES = ["central", "backdrop", "incidental", "absent"];
export const SENSORY_KINDS = ["weather", "temperature", "lighting", "sound", "smell", "touch", "taste", "sight", "motion"];
export const PRESENCE = ["alone", "alone_among_strangers", "one_other", "small_group", "crowd", "unclear"];

/* ---------- a tiny schema language ---------- */

const str = (max, description) => ({ kind: "string", max, description });
const num = description => ({ kind: "unit", description: `${description} A number from 0 to 1.` });
const bool = description => ({ kind: "boolean", description });
const oneOf = (values, description) => ({ kind: "enum", values, description });
const list = (item, max, description) => ({ kind: "array", item, max, description });
const obj = (fields, description) => ({ kind: "object", fields, description });

const basis = oneOf(BASES, "explicit: the memory states it. inferred: your interpretation of what the memory implies.");
const confidence = num("How sure you are. Explicit facts are usually 0.85 or more. Inferences rarely deserve more than 0.75, and possible readings the text does not support deserve 0.4 or less.");

const targetItem = (key, values) => obj({
  [key]: oneOf(values, "A term from the standard vocabulary."),
  weight: num("How strongly the fragrance should carry this, for this memory as a whole."),
  basis, confidence,
  reason: str(200, "Which part of the narrative this comes from, in a short phrase."),
});
const avoidItem = (key, values) => obj({
  [key]: oneOf(values, "A term from the standard vocabulary."),
  severity: num("How badly this would clash with the experience."),
  reason: str(200, "Why it would clash, in a short phrase."),
});
const phase = description => obj({
  supported: bool("true only if the memory gives evidence about this phase."),
  description: str(240, "The emotional state in this phase, or an empty string."),
  emotions: list(oneOf(EMOTIONS, "Emotion term."), 4, "Emotion terms for this phase."),
  basis, confidence,
}, description);

export const ANALYSIS_SPEC = obj({
  status: oneOf(STATUSES, "analyzed for any memory, moment, object, place, person, smell, routine, atmosphere or imagined scene, however short. not_a_memory when the text describes no experience at all (for example only instructions, questions or gibberish). too_vague only when there is nothing to interpret (for example \"a memory\" or \"idk\")."),
  status_reason: str(240, "One short sentence explaining the status."),
  reading: str(320, "One or two warm sentences in the second person that reflect the memory back, as interpreted. No perfume names, no brands, no notes, no recommendations. Inferred feelings are phrased as what the memory evokes, not as facts about the visitor."),
  central_event: obj({
    summary: str(240, "What happened, at its core."),
    significance: str(320, "Why it matters within the memory."),
    basis, confidence,
  }),
  primary_emotion: obj({
    emotion: oneOf(EMOTIONS, "Closest standard emotion term."),
    description: str(240, "The emotional experience in plain words, nuance included."),
    basis, confidence,
  }),
  secondary_emotions: list(obj({
    emotion: oneOf(EMOTIONS, "Closest standard emotion term."),
    description: str(240, "How it shows up."),
    relation: oneOf(RELATIONS, "How it sits next to the primary emotion."),
    basis, confidence,
  }), 6, "Other emotions, including mixed or contradictory ones."),
  emotional_arc: obj({
    before: phase("Before the event."),
    during: phase("During the event."),
    after: phase("After the event."),
  }),
  environment: obj({
    setting: str(240, "The physical place or places."),
    setting_role: oneOf(SETTING_ROLES, "How much the place matters to the meaning."),
    basis, confidence,
  }),
  sensory_details: list(obj({
    kind: oneOf(SENSORY_KINDS, "Kind of detail."),
    detail: str(200, "The detail."),
    basis, confidence,
  }), 10, "Weather, temperature, lighting and other sensory details."),
  social_context: obj({
    presence: oneOf(PRESENCE, "Who was there."),
    intimacy: num("Closeness with the people involved."),
    isolation: num("How alone or cut off the person feels."),
    description: str(240, "The social situation."),
    basis, confidence,
  }),
  intensity: obj({
    value: num("Emotional intensity of the memory."),
    description: str(200, "Why."),
    confidence,
  }),
  themes: list(obj({
    theme: str(80, "Short theme name."),
    description: str(200, "How it shows up."),
  }), 5, "Narrative themes."),
  progression: str(320, "How the narrative moves through time, in one or two sentences."),
  details: list(obj({
    phrase: str(120, "The words from the memory."),
    role: oneOf(DETAIL_ROLES, "What this detail does in the narrative."),
    interpretation: str(240, "What it contributes, given the context."),
    basis, confidence,
  }), 12, "Notable words or objects and how central they are."),
  open_interpretations: list(obj({
    interpretation: str(200, "A plausible reading."),
    why_not_assumed: str(200, "Why the memory does not establish it."),
  }), 5, "Readings that are possible but not established. Do not build the target on these."),
  target: obj({
    emotions: list(targetItem("dimension", EMOTIONS), 6, "Emotions the fragrance should evoke."),
    textures: list(targetItem("dimension", TEXTURES), 6, "Olfactory textures."),
    atmospheres: list(targetItem("dimension", ATMOSPHERES), 4, "Atmospheres."),
    sensory: list(obj({
      dimension: oneOf(SENSORY_TARGETS, "Sensory scale."),
      value: num("Where on the spectrum the fragrance should sit (see the scale definitions)."),
      basis, confidence,
      reason: str(200, "Which part of the narrative this comes from."),
    }), 7, "Sensory spectrum targets."),
    accords: list(targetItem("accord", ACCORDS), 6, "Accords that would suit the memory."),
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
  }, "Fragrance characteristics that would strongly contradict the experience."),
});

/* ---------- JSON schema for structured outputs ---------- */

export function toJsonSchema(spec = ANALYSIS_SPEC) {
  const d = spec.description ? { description: spec.description } : {};
  switch (spec.kind) {
    case "string": return { type: "string", ...d };
    case "unit": return { type: "number", ...d };
    case "boolean": return { type: "boolean", ...d };
    case "enum": return { type: "string", enum: spec.values, ...d };
    case "array": return { type: "array", items: toJsonSchema(spec.item), ...d };
    case "object": return {
      type: "object", ...d,
      properties: Object.fromEntries(Object.entries(spec.fields).map(([k, v]) => [k, toJsonSchema(v)])),
      required: Object.keys(spec.fields),
      additionalProperties: false,
    };
  }
  throw new Error(`Unknown schema kind ${spec.kind}`);
}

/* ---------- validation ---------- */

class Invalid extends Error {}

// Control characters other than tab and newline
const CONTROL = new RegExp("[\\u0000-\\u0008\\u000b-\\u001f\\u007f]", "g");

// Returns a cleaned copy: unknown keys dropped, strings trimmed and capped, numbers
// clamped into 0 to 1, arrays capped. Throws Invalid when something required is
// missing or the wrong type. Array items that break the schema (for example a term
// outside the vocabulary) are dropped and reported in warnings.
function check(spec, value, path, warnings) {
  switch (spec.kind) {
    case "string":
      if (typeof value !== "string") throw new Invalid(`${path} should be text`);
      return value.replace(CONTROL, "").trim().slice(0, spec.max);
    case "unit":
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Invalid(`${path} should be a number`);
      return Math.min(1, Math.max(0, value));
    case "boolean":
      if (typeof value !== "boolean") throw new Invalid(`${path} should be true or false`);
      return value;
    case "enum":
      if (!spec.values.includes(value)) throw new Invalid(`${path} has an unknown value`);
      return value;
    case "array": {
      if (!Array.isArray(value)) throw new Invalid(`${path} should be a list`);
      const out = [];
      value.forEach((item, i) => {
        try { out.push(check(spec.item, item, `${path}[${i}]`, warnings)); }
        catch (e) { if (e instanceof Invalid) warnings.push(`dropped ${path}[${i}]: ${e.message}`); else throw e; }
      });
      if (out.length > spec.max) warnings.push(`${path} capped at ${spec.max}`);
      return out.slice(0, spec.max);
    }
    case "object": {
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new Invalid(`${path} should be an object`);
      const out = {};
      for (const [k, sub] of Object.entries(spec.fields)) {
        if (!(k in value)) throw new Invalid(`${path}.${k} is missing`);
        out[k] = check(sub, value[k], `${path}.${k}`, warnings);
      }
      Object.keys(value).filter(k => !(k in spec.fields)).forEach(k => warnings.push(`ignored unknown field ${path}.${k}`));
      return out;
    }
  }
  throw new Error(`Unknown schema kind ${spec.kind}`);
}

// When the same term appears twice in one list, keep the stronger entry
function dedupe(items, key, strength) {
  const best = new Map();
  items.forEach(it => { const prev = best.get(it[key]); if (!prev || strength(it) > strength(prev)) best.set(it[key], it); });
  return [...best.values()];
}

export const MIN_CONFIDENCE = 0.2;

export function validateAnalysis(raw) {
  const warnings = [];
  let value;
  try { value = check(ANALYSIS_SPEC, raw, "analysis", warnings); }
  catch (e) {
    if (e instanceof Invalid) return { ok: false, errors: [e.message], warnings };
    throw e;
  }
  const t = value.target, a = value.avoid;
  t.emotions = dedupe(t.emotions, "dimension", x => x.weight * x.confidence);
  t.textures = dedupe(t.textures, "dimension", x => x.weight * x.confidence);
  t.atmospheres = dedupe(t.atmospheres, "dimension", x => x.weight * x.confidence);
  t.sensory = dedupe(t.sensory, "dimension", x => x.confidence);
  t.accords = dedupe(t.accords, "accord", x => x.weight * x.confidence);
  a.emotions = dedupe(a.emotions, "dimension", x => x.severity);
  a.textures = dedupe(a.textures, "dimension", x => x.severity);
  a.atmospheres = dedupe(a.atmospheres, "dimension", x => x.severity);
  a.accords = dedupe(a.accords, "accord", x => x.severity);
  a.sensory = dedupe(a.sensory, "dimension", x => x.severity);

  if (value.status === "analyzed") {
    const usable = [...t.emotions, ...t.textures, ...t.atmospheres, ...t.sensory, ...t.accords].filter(x => x.confidence >= MIN_CONFIDENCE);
    if (!usable.length) return { ok: false, errors: ["analysis has no usable target dimensions"], warnings };
  }
  return { ok: true, value, warnings };
}

/* ---------- how sure the reading is ---------- */

// How firmly a validated reading stands, kept apart from how well any perfume fits it.
// Derived from the reading's own confidences, so it needs nothing extra from Claude:
//   high      the memory states or clearly carries its feeling and gives plenty to match
//   moderate  a reasonable reading with some inference; results come with a softer framing
//   low       a short or open memory; results still come first, with an optional way to
//             make them more personal
// Only a reading with no usable target at all fails validation (above), which is what
// turns a genuinely empty memory into a request for more.
export const CONFIDENCE_LEVELS = ["high", "moderate", "low"];

export function readingConfidence(a) {
  if (!a || a.status !== "analyzed") return "low";
  const t = a.target;
  const usable = [...t.emotions, ...t.textures, ...t.atmospheres, ...t.sensory, ...t.accords].filter(x => x.confidence >= MIN_CONFIDENCE);
  const emotions = t.emotions.filter(x => x.confidence >= MIN_CONFIDENCE);
  const primary = a.primary_emotion.confidence;
  const centered = !!a.central_event.summary && a.central_event.confidence >= 0.7;
  if (primary < 0.5 || usable.length < 4 || !emotions.length) return "low";
  if (primary >= 0.7 && centered && usable.length >= 6 && emotions.length >= 2) return "high";
  return "moderate";
}

/* ---------- shared with the song interpretation schema ---------- */

// The schema builders and the strict checker, reused by js/song-interpretation-schema.js so
// both Claude readings are described and validated the same way.
export { str, num, bool, oneOf, list, obj, dedupe };
export function checkSpec(spec, raw, path = "value") {
  const warnings = [];
  try { return { ok: true, value: check(spec, raw, path, warnings), warnings }; }
  catch (e) {
    if (e instanceof Invalid) return { ok: false, errors: [e.message], warnings };
    throw e;
  }
}
