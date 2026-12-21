// "What does this song make you feel?" For a song Sillage doesn't know well (or can't
// read right now), the visitor picks one or more feelings. Each is a fixed mapping onto
// vocabulary v1 emotions and narratives, written down in docs/MUSIC.md and tested in
// tests/song-feelings.test.mjs. The result is the visitor's own layer of the match, in
// the same shape as a reading of their words, scored by the shared engine through
// js/song-match.js. It never stands in for the song's own reading, and results that rest
// on it say so ("Inspired by how this song feels to you"). No network, no paid calls.

// weight: how strongly the feeling carries each attribute
export const FEELINGS = [
  { id: "falling-in-love", label: "Falling in love", emotions: { romance: .9, joy: .6, playfulness: .4 }, narratives: { "first-love": .8 } },
  { id: "quiet-longing", label: "Quiet longing", emotions: { longing: .9, solitude: .5, calm: .4 }, narratives: { daydream: .4 } },
  { id: "bittersweet-nostalgia", label: "Bittersweet nostalgia", emotions: { nostalgia: .9, melancholy: .5, comfort: .3 }, narratives: { homecoming: .4 } },
  { id: "unrequited-love", label: "Unrequited love", emotions: { longing: .8, romance: .6, melancholy: .5 }, narratives: { secret: .5 } },
  { id: "comfort", label: "Comfort and familiarity", emotions: { comfort: .9, calm: .6, nostalgia: .3 }, narratives: { homecoming: .6, sanctuary: .5 } },
  { id: "romantic-tension", label: "Romantic tension", emotions: { romance: .7, sensuality: .6, mystery: .6 }, narratives: { seduction: .6, secret: .4 } },
  { id: "heartbreak", label: "Heartbreak", emotions: { melancholy: .9, longing: .6 }, narratives: { heartbreak: .9, farewell: .4 } },
  { id: "moving-on", label: "Moving on", emotions: { confidence: .7, joy: .4, melancholy: .3 }, narratives: { reinvention: .8, farewell: .5 } },
  { id: "dreaminess", label: "Dreaminess", emotions: { calm: .6, mystery: .4, playfulness: .3 }, narratives: { daydream: .9 } },
  { id: "freedom", label: "Freedom", emotions: { joy: .7, confidence: .6, playfulness: .4 }, narratives: { escape: .8, adventure: .6 } },
  { id: "sensuality", label: "Sensuality", emotions: { sensuality: .9, romance: .5, confidence: .4 }, narratives: { seduction: .7 } },
  { id: "melancholy", label: "Melancholy", emotions: { melancholy: .9, solitude: .5, calm: .3 }, narratives: {} },
];
export const FEELING_IDS = FEELINGS.map(f => f.id);
// The visitor said it, so it counts as explicit; still short of certain, since a feeling
// word is broad
export const FEELING_CONFIDENCE = .8;

const byId = new Map(FEELINGS.map(f => [f.id, f]));
const item = (key, k, weight) => ({ [key]: k, weight, basis: "explicit", confidence: FEELING_CONFIDENCE, reason: "how the song feels to you" });

// Merge attribute weights across the chosen feelings: the strongest mention wins, and a
// feeling more of them share gets a small lift
function combine(chosen, field) {
  const acc = new Map();
  for (const f of chosen) for (const [k, w] of Object.entries(f[field])) {
    const a = acc.get(k) || { max: 0, n: 0 };
    a.max = Math.max(a.max, w); a.n++;
    acc.set(k, a);
  }
  return [...acc].map(([k, a]) => [k, Math.min(1, a.max + .05 * (a.n - 1))]).sort((x, y) => y[1] - x[1]);
}

// ids: the chosen feelings, in the order chosen. Returns null when none are valid.
export function feelingsReading(ids) {
  const chosen = [...new Set(ids || [])].map(id => byId.get(id)).filter(Boolean);
  if (!chosen.length) return null;
  const emotions = combine(chosen, "emotions");
  const narratives = combine(chosen, "narratives");
  const labels = chosen.map(f => f.label.toLowerCase());
  return {
    status: "analyzed",
    status_reason: "Feelings the visitor chose.",
    layer: "feelings",
    reading: `For you, this song feels like ${labels.length < 2 ? labels[0] : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`}.`,
    feelings: chosen.map(f => f.id),
    primary_emotion: { emotion: emotions[0][0], description: "", basis: "explicit", confidence: FEELING_CONFIDENCE },
    secondary_emotions: emotions.slice(1, 4).map(([k]) => ({ emotion: k, description: "", relation: "complements", basis: "explicit", confidence: FEELING_CONFIDENCE * .75 })),
    target: {
      emotions: emotions.slice(0, 6).map(([k, w]) => item("dimension", k, w)),
      narratives: narratives.slice(0, 3).map(([k, w]) => item("narrative", k, w)),
      textures: [], atmospheres: [], sensory: [], accords: [],
    },
    avoid: { emotions: [], textures: [], atmospheres: [], sensory: [], accords: [] },
  };
}

// The visitor's words (a validated reading) and their chosen feelings as one layer.
// Either may be missing. The words lead the description; the feelings add to the target.
export function withFeelings(words, ids) {
  const feel = feelingsReading(ids);
  if (!words) return feel;
  if (!feel) return words;
  const merge = (a = [], b = [], key) => {
    const best = new Map();
    for (const it of [...a, ...b]) { const prev = best.get(it[key]); if (!prev || it.weight * it.confidence > prev.weight * prev.confidence) best.set(it[key], it); }
    return [...best.values()];
  };
  return {
    ...words,
    feelings: feel.feelings,
    target: {
      ...words.target,
      emotions: merge(words.target.emotions, feel.target.emotions, "dimension"),
      narratives: merge(words.target.narratives, feel.target.narratives, "narrative"),
    },
  };
}
