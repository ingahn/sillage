// Hand-written analyses in the shape Claude returns, for tests that must not call the
// API. Each one is what a careful reading of the memory should produce.

const phase = (supported = false, emotions = [], description = "") => ({ supported, description, emotions, basis: "inferred", confidence: supported ? 0.6 : 0 });
const T = (dimension, weight, confidence, basis = "inferred", reason = "") => ({ dimension, weight, basis, confidence, reason });
const A = (accord, weight, confidence, basis = "inferred", reason = "") => ({ accord, weight, basis, confidence, reason });
const S = (dimension, value, confidence, basis = "inferred", reason = "") => ({ dimension, value, basis, confidence, reason });

export function analysis(overrides = {}) {
  const base = {
    status: "analyzed",
    status_reason: "A described experience.",
    reading: "A moment that stayed with you.",
    central_event: { summary: "", significance: "", basis: "explicit", confidence: 0.9 },
    primary_emotion: { emotion: "calm", description: "", basis: "inferred", confidence: 0.6 },
    secondary_emotions: [],
    emotional_arc: { before: phase(), during: phase(), after: phase() },
    environment: { setting: "", setting_role: "backdrop", basis: "explicit", confidence: 0.8 },
    sensory_details: [],
    social_context: { presence: "unclear", intimacy: 0, isolation: 0, description: "", basis: "inferred", confidence: 0.3 },
    intensity: { value: 0.5, description: "", confidence: 0.6 },
    themes: [],
    progression: "",
    details: [],
    open_interpretations: [],
    target: { emotions: [], textures: [], atmospheres: [], sensory: [], accords: [] },
    avoid: { emotions: [], textures: [], atmospheres: [], sensory: [], accords: [] },
  };
  const out = { ...base, ...overrides };
  out.target = { ...base.target, ...(overrides.target || {}) };
  out.avoid = { ...base.avoid, ...(overrides.avoid || {}) };
  return out;
}

// "The ride back home on the bus on a rainy day after you just ended it with your situationship."
export const SITUATIONSHIP = analysis({
  reading: "You were heading home in the rain, carrying the quiet weight of something you had just ended.",
  central_event: { summary: "Ending an ambiguous romantic relationship.", significance: "The ride is the first stretch of time alone with the decision.", basis: "explicit", confidence: 0.92 },
  primary_emotion: { emotion: "melancholy", description: "A subdued, reflective sadness.", basis: "inferred", confidence: 0.7 },
  secondary_emotions: [
    { emotion: "solitude", description: "Alone with the decision among strangers.", relation: "complements", basis: "inferred", confidence: 0.65 },
    { emotion: "calm", description: "Possibly some settling now that it is said.", relation: "contrasts", basis: "inferred", confidence: 0.35 },
  ],
  emotional_arc: { before: phase(), during: phase(true, ["melancholy"], "Heavy and inward."), after: phase() },
  environment: { setting: "A city bus on a rainy day, heading home.", setting_role: "backdrop", basis: "explicit", confidence: 0.9 },
  sensory_details: [{ kind: "weather", detail: "rain", basis: "explicit", confidence: 0.95 }, { kind: "motion", detail: "a bus ride", basis: "explicit", confidence: 0.95 }],
  social_context: { presence: "alone_among_strangers", intimacy: 0.1, isolation: 0.7, description: "Alone on public transit.", basis: "inferred", confidence: 0.6 },
  intensity: { value: 0.55, description: "Real but contained.", confidence: 0.6 },
  details: [
    { phrase: "ended it with your situationship", role: "central", interpretation: "The emotional core.", basis: "explicit", confidence: 0.95 },
    { phrase: "rainy day", role: "atmospheric", interpretation: "Gray, wet, cool backdrop.", basis: "explicit", confidence: 0.9 },
    { phrase: "home", role: "setting_or_destination", interpretation: "Where the bus is going, not a source of comfort.", basis: "explicit", confidence: 0.85 },
  ],
  open_interpretations: [
    { interpretation: "Regret", why_not_assumed: "Not stated." },
    { interpretation: "Relief", why_not_assumed: "Not stated." },
  ],
  target: {
    emotions: [T("melancholy", 0.8, 0.7), T("solitude", 0.7, 0.65), T("calm", 0.3, 0.35)],
    textures: [T("watery", 0.7, 0.75), T("mineral", 0.6, 0.65), T("airy", 0.3, 0.5)],
    atmospheres: [T("rainy", 0.7, 0.9, "explicit"), T("urban", 0.6, 0.8, "explicit")],
    sensory: [S("temperature", 0.3, 0.7), S("brightness", 0.3, 0.65), S("sweetness", 0.2, 0.6), S("wetness", 0.8, 0.8)],
    accords: [A("musk", 0.6, 0.6), A("aquatic", 0.5, 0.55), A("powdery", 0.3, 0.45)],
  },
  avoid: {
    accords: [{ accord: "gourmand", severity: 0.8, reason: "Sugary cheer clashes with the mood." }],
    atmospheres: [{ dimension: "nightlife", severity: 0.6, reason: "Party energy." }, { dimension: "sunlit", severity: 0.6, reason: "Holiday brightness." }],
    sensory: [{ dimension: "sweetness", direction: "high", severity: 0.7, reason: "Too sweet." }],
  },
});

// "Dancing in the rain at my best friend's wedding, everyone soaked and screaming with laughter."
export const RAIN_WEDDING = analysis({
  central_event: { summary: "Celebrating a best friend's wedding when rain arrived.", significance: "Shared joy made bigger by the chaos.", basis: "explicit", confidence: 0.9 },
  primary_emotion: { emotion: "joy", description: "Exuberant shared happiness.", basis: "explicit", confidence: 0.9 },
  secondary_emotions: [{ emotion: "playfulness", description: "Silly, soaked fun.", relation: "complements", basis: "explicit", confidence: 0.85 }],
  social_context: { presence: "crowd", intimacy: 0.8, isolation: 0, description: "Close friends and guests.", basis: "explicit", confidence: 0.85 },
  details: [{ phrase: "rain", role: "atmospheric", interpretation: "Adds wild, wet energy to a joyful scene.", basis: "explicit", confidence: 0.9 }],
  target: {
    emotions: [T("joy", 0.9, 0.9, "explicit"), T("playfulness", 0.8, 0.85, "explicit"), T("romance", 0.4, 0.5)],
    textures: [T("watery", 0.4, 0.7), T("crisp", 0.5, 0.6)],
    atmospheres: [T("rainy", 0.4, 0.9, "explicit"), T("nightlife", 0.4, 0.5)],
    sensory: [S("brightness", 0.8, 0.7), S("intensity", 0.85, 0.8)],
    accords: [A("citrus", 0.6, 0.6), A("fruity", 0.5, 0.5), A("white floral", 0.4, 0.45)],
  },
  avoid: { emotions: [{ dimension: "melancholy", severity: 0.8, reason: "The memory is joyful." }] },
});

// "Driving home from work on a Tuesday, stuck in traffic." (home is a destination)
export const HOME_COMMUTE = analysis({
  central_event: { summary: "An ordinary commute home.", significance: "Routine, a little tedious.", basis: "explicit", confidence: 0.85 },
  primary_emotion: { emotion: "calm", description: "Flat, routine, mildly restless.", basis: "inferred", confidence: 0.45 },
  details: [{ phrase: "home", role: "setting_or_destination", interpretation: "Where the drive ends.", basis: "explicit", confidence: 0.9 }],
  target: {
    emotions: [T("calm", 0.5, 0.45), T("solitude", 0.4, 0.4)],
    textures: [T("mineral", 0.4, 0.5), T("crisp", 0.3, 0.4)],
    atmospheres: [T("urban", 0.7, 0.85, "explicit"), T("domestic", 0.1, 0.3)],
    sensory: [S("intensity", 0.3, 0.6)],
    accords: [A("woody", 0.4, 0.4), A("citrus", 0.3, 0.35)],
  },
});

// "The first night back home after two years abroad. My mom's kitchen smelled like cardamom and I cried at the table."
export const HOME_RETURN = analysis({
  central_event: { summary: "Coming home after two years away.", significance: "Reunion with family and the comfort of belonging.", basis: "explicit", confidence: 0.92 },
  primary_emotion: { emotion: "comfort", description: "Overwhelming relief and belonging.", basis: "inferred", confidence: 0.75 },
  secondary_emotions: [{ emotion: "nostalgia", description: "Two years of missing it.", relation: "complements", basis: "inferred", confidence: 0.7 }],
  details: [
    { phrase: "home", role: "central", interpretation: "Home itself is the emotional core.", basis: "explicit", confidence: 0.9 },
    { phrase: "cardamom", role: "atmospheric", interpretation: "The smell of the family kitchen.", basis: "explicit", confidence: 0.9 },
  ],
  target: {
    emotions: [T("comfort", 0.9, 0.75), T("nostalgia", 0.7, 0.7), T("joy", 0.4, 0.5)],
    textures: [T("creamy", 0.5, 0.55), T("gourmand", 0.4, 0.5)],
    atmospheres: [T("domestic", 0.9, 0.9, "explicit")],
    sensory: [S("temperature", 0.75, 0.7), S("sweetness", 0.55, 0.5)],
    accords: [A("spicy", 0.6, 0.85, "explicit", "cardamom"), A("milky", 0.4, 0.45), A("vanilla", 0.3, 0.4)],
  },
});
