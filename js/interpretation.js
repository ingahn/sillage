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
  song: [
    {
      id: "overall", label: "Overall experience", hint: "Sound, mood and title, in balance",
      weights: {}, secondary: ["emotional", "atmospheric"],
      reading: "",
    },
    {
      id: "lyrical", label: "Lyrical meaning", hint: "What the words point to",
      weights: { semantic: 3.2, notes: 1.6, emotions: 1, sensory: .55, textures: .6, atmospheres: .7 },
      secondary: ["emotional", "sonic"],
      reading: "Read for its lyrical meaning. Sillage has no licensed lyrics, so this leans on what the title says and never guesses the words.",
      needs: "semantic",
      limited: "This title doesn't carry enough meaning on its own to lead, so the reading falls back to the sound and mood.",
    },
    {
      id: "sonic", label: "Sonic atmosphere", hint: "The sound itself: tempo, warmth, texture",
      weights: { sensory: 1.7, textures: 1.7, atmospheres: 1.35, emotions: .65, semantic: .3, notes: .8 },
      secondary: ["emotional", "semantic"],
      reading: "Read for its sonic atmosphere, the measured sound leads: how warm or bright it is, how dense, how it moves.",
      needs: "sensory",
      limited: "There's no preview to measure, so the sound can't lead. The reading leans on the title instead.",
    },
    {
      id: "emotional", label: "Emotional experience", hint: "How it makes you feel",
      weights: { emotions: 1.8, semantic: 1.1, sensory: .85, textures: .7, atmospheres: .6, notes: .9 },
      secondary: ["sonic", "semantic"],
      reading: "Read for its emotional experience, the mood of the track leads and its production stays in the background.",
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
