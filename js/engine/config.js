// Every tunable number in the recommendation engine lives here, so calibration
// never means hunting through scoring code. Values are starting points, not truths.

// Scoring groups and the vocabulary groups they read. "sensory" is the spectrum
// group (dimensions); "olfactory" is the notes channel.
export const SCORE_GROUPS = {
  emotional: "emotional",
  atmospheric: "atmospheric",
  sensory: "dimensions",
  textural: "textural",
  narrative: "narrative",
  olfactory: "olfactory",
};

// Base group weights per input kind. A song is read from its interpretation (no audio is
// measured, see docs/MUSIC.md), so its narrative counts and its sensory scales are
// interpretive, not measurements; memories carry places and stories. Groups an input
// does not know hand their weight to the rest, so a song with no reliable sound
// information is never marked down for it.
export const GROUP_WEIGHTS = {
  song: { emotional: .30, sensory: .12, textural: .12, atmospheric: .16, narrative: .14, olfactory: .10, semantic: .06 },
  memory: { emotional: .28, sensory: .10, textural: .10, atmospheric: .16, narrative: .14, olfactory: .10, semantic: .12 },
};

// When the person names smells outright (the analyzers' weight >= namedThreshold),
// the olfactory group counts this many times more: a named note is the most direct
// evidence an input can give about what it should smell like.
export const NAMED_NOTES = { namedThreshold: .8, olfactoryBoost: 2 };

// Per-attribute importance inside a group (default 1). Lower means the
// attribute is a weaker signal of character.
export const ATTRIBUTE_WEIGHTS = {
  dimensions: { intensity: .7, wetness: .7, airiness: .8 },
};

export const SCORING = {
  noiseFloor: .08,          // target intensities below this count as evaluated absent (0)
  minGroupConfidence: .05,  // groups the input is less sure of than this are dropped
  spectrumScale: .5,        // a mean spectrum gap of this size scores 0
  minCoverage: .5,          // fragrances covering less of the target than this are excluded
  coveragePenalty: .5,      // score multiplier at coverage c: 1 - coveragePenalty * (1 - c)
  excludeStatuses: ["pending"],
  maxContradictionPenalty: .3,
  shortlistSize: 20,
};

export const SEMANTIC = {
  // Cosine similarities from small sentence models crowd into a narrow band;
  // the engine rescales them across the eligible catalog before mixing.
  minSpread: .02,           // below this spread the semantic channel is treated as uninformative
};

// Contradictions. Each rule penalizes a fragrance that is strong on `against`
// when the input is strong on `when`. Penalty = importance x input confidence x
// input strength x fragrance strength. A rule is skipped when the input itself
// holds the opposing quality (bittersweet memories are allowed to be sweet).
// Contrasts that are often wanted together (joy with melancholy, calm with
// mystery) are deliberately absent.
export const CONTRADICTIONS = [
  { id: "grief-vs-party", when: "narrative.heartbreak", against: "narrative.celebration", importance: .9, label: "a celebration scent for a heartbreak" },
  { id: "grief-vs-play", when: "emotional.melancholy", against: "emotional.playfulness", importance: .6, label: "playful where the input is sad" },
  { id: "loss-vs-party", when: "narrative.farewell", against: "narrative.celebration", importance: .5, label: "festive where the input is a goodbye" },
  { id: "solitude-vs-crowd", when: "emotional.solitude", against: "atmospheric.nightlife", importance: .6, label: "a crowd scent for a solitary moment" },
  { id: "calm-vs-club", when: "emotional.calm", against: "atmospheric.nightlife", importance: .4, label: "a night-out scent for a calm moment" },
  { id: "winter-vs-beach", when: "atmospheric.wintry", against: "atmospheric.seaside", importance: .4, label: "a beach scent for a winter scene" },
  { id: "beach-vs-winter", when: "atmospheric.seaside", against: "atmospheric.wintry", importance: .4, label: "a winter scent for a beach scene" },
  { id: "comfort-vs-edge", when: "emotional.comfort", against: "aesthetic.grunge", importance: .3, label: "an edgy scent for a comforting moment" },
  // Spectrum clashes: both sides clearly on opposite ends of the same scale
  { id: "temperature", spectrum: "dimensions.temperature", importance: .7, label: "opposite temperature" },
  { id: "sweetness", spectrum: "dimensions.sweetness", importance: .5, label: "opposite sweetness" },
  { id: "density", spectrum: "dimensions.density", importance: .5, label: "opposite weight" },
  { id: "intensity", spectrum: "dimensions.intensity", importance: .3, label: "opposite intensity" },
];
export const SPECTRUM_CLASH_MARGIN = .2;
// Input-specific avoid lists (from a reading that names what would clash): penalty =
// avoidImportance x severity x fragrance strength (or distance past the clash side).
// maxItems: only the most severe avoid items count, so a long list of small dislikes can't
// drag down every perfume (the live check of Dec 20, 2026 found song readings listing up to
// 16, which cut every match by up to 12 points). Ties keep the reading's own order.
export const AVOID = { importance: .5, sideThreshold: .65, maxItems: 5 }; // both sides must be at least this far from 0.5, on opposite sides

export const RERANK = {
  shortlist: 20,
  numericWeight: .7,        // final = numericWeight x numeric + contextWeight x contextual
  contextWeight: .3,
  overtakeFloor: .85,       // a candidate can pass the numeric leader only if its numeric score is at least this share of the leader's
  timeoutMs: 12000,
};

export const PICKS = {
  relevanceFloor: .8,       // picks 2 and 3 must score at least this share of the top final score (.7 until
                            // Dec 20, 2026: it let 10th to 13th-ranked perfumes in on one channel alone)
  diversity: .15,           // penalty x profile similarity to picks already chosen
  sameBrand: .02,           // a nudge, not a rule
  roleMix: .55,             // role score = roleMix x lens similarity + (1 - roleMix) x final
};
