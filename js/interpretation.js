// Interpretation lenses: which part of a memory or song should count the most.
// Each lens is configuration, not a list of perfumes. It multiplies the engine's base
// group weights (js/engine/, through js/engine/app-adapter.js) and says which readings the two secondary
// picks should follow. "overall" changes nothing, so it reproduces the default ranking.
//
// Facets the engine knows how to pick for (see FACET_ROLE in js/engine/app-adapter.js):
//   emotional    the feeling
//   atmospheric  the setting, felt through place, texture and air
//   sonic        the sound itself (songs): sensory scales and texture
//   semantic     the meaning: the memory read as a whole story, or a song's title

export const DEFAULT_LENS = "overall";

export const LENSES = {
  memory: [
    {
      id: "overall", label: "Overall experience", hint: "Everything, in balance",
      weights: {}, secondary: ["emotional", "atmospheric"],
      reading: "",
    },
    {
      id: "emotional", label: "Emotional experience", hint: "How it felt",
      weights: { emotions: 1.8, semantic: 1.15, sensory: .8, textures: .7, atmospheres: .55, notes: .9 },
      secondary: ["atmospheric", "semantic"],
      reading: "Read for its emotional experience, the feeling leads and the setting stays in soft focus.",
    },
    {
      id: "surroundings", label: "Physical surroundings", hint: "Where you were: place, weather, air",
      weights: { atmospheres: 1.9, textures: 1.6, sensory: 1.35, notes: 1.3, emotions: .55, semantic: .8 },
      secondary: ["emotional", "semantic"],
      reading: "Read for its physical surroundings, the air, light and texture of the place come first, and the feeling follows from them.",
    },
    {
      id: "artistic", label: "Artistic interpretation", hint: "A freer, more imaginative reading",
      weights: { semantic: 2.3, textures: 1.25, emotions: .9, atmospheres: .8, sensory: .7, notes: .7 },
      secondary: ["emotional", "atmospheric"],
      reading: "Read as a work of art, the memory is taken as a whole story and translated more freely, so the matches can be less literal.",
    },
  ],
  // Songs are read from Sillage's interpretation of the recording (server/music/), never
  // from audio or lyrics. js/song-match.js decides when a lens can't lead (no association,
  // no documented sound, no known story) and falls back to overall with the reason.
  song: [
    {
      id: "overall", label: "Overall feeling", hint: "Feeling, meaning and atmosphere, in balance",
      weights: {}, secondary: ["emotional", "atmospheric"],
      reading: "",
    },
    {
      id: "narrative", label: "Meaning and narrative", hint: "What the song is about",
      weights: { narrative: 2.2, emotions: 1.2, atmospheres: .7, textures: .7, sensory: .6, notes: .8 },
      secondary: ["emotional", "semantic"],
      reading: "Read for its meaning and story. Sillage uses no lyrics, so this is our own interpretation of what the song is about, in our words.",
      limited: "We don't know enough about this song's story to lead with it, so the reading stays balanced.",
    },
    {
      id: "sonic", label: "Sound and atmosphere", hint: "Its texture and the world it builds",
      weights: { atmospheres: 1.8, textures: 1.7, sensory: 1.4, emotions: .7, narrative: .5, notes: 1 },
      secondary: ["atmospheric", "emotional"],
      reading: "Read for its sound and atmosphere as they are documented, not measured: Sillage never listens to or analyzes the audio.",
      limited: "We haven't heard this recording and its sound isn't reliably documented, so we won't invent it. The reading stays balanced.",
    },
    {
      id: "personal", label: "Personal association", hint: "What it means to you",
      weights: { emotions: 1.2, atmospheres: 1.2 },
      secondary: ["emotional", "atmospheric"],
      reading: "Read through your own association: what the song means to you leads, and the song's own reading stays in the background.",
      limited: "Add what the song means to you to read it this way. Until then the reading stays balanced.",
    },
  ],
};

export function getLens(kind, id) {
  const list = LENSES[kind] || LENSES.memory;
  return list.find(l => l.id === id) || list[0];
}

// Feedback tuning: what visitors on this device said the reading missed.
// A miss on an aspect gently raises the weight of the matching part of the profile for
// future runs of the same kind. Bounded (never more than +25%) and only after enough
// answers to mean something, so one click can't swing the results.
export const FEEDBACK_ASPECTS = {
  feeling: { label: "The feeling", groups: ["emotions"] },
  atmosphere: { label: "The atmosphere", groups: ["atmospheres", "textures", "sensory"] },
  narrative: { label: "The story", groups: ["semantic", "notes"] },
};
export const TUNING = { minAnswers: 3, maxBoost: .25 };

// answers: [{ aspect, verdict: "yes" | "no" }] from earlier runs of one kind
export function tuningFrom(answers) {
  const out = {};
  for (const [aspect, { groups }] of Object.entries(FEEDBACK_ASPECTS)) {
    const mine = answers.filter(a => a.aspect === aspect);
    if (mine.length < TUNING.minAnswers) continue;
    const missRate = mine.filter(a => a.verdict === "no").length / mine.length;
    const boost = Math.min(TUNING.maxBoost, missRate * TUNING.maxBoost * 1.5);
    if (boost < .02) continue;
    groups.forEach(g => { out[g] = Math.max(out[g] || 1, 1 + boost); });
  }
  return out;
}
