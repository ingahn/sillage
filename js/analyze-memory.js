// Memory analyzer: reads a described memory as one story, not a bag of keywords.
// It runs entirely in the browser in two layers:
//   1. A narrative reader: clauses, contrast ("but", "even though"), negation,
//      the central event, the scene, the weather, who was there and what it smelled like.
//   2. A semantic layer: the sentence-embedding model compares the memory (and each
//      clause) with prototype descriptions of every emotion, atmosphere and texture.
// The central event outweighs incidental objects and places, and a destination
// ("the bus ride home") is never read as the scene ("at home").
// The reader and the semantic scoring live in js/narrative-reader.js.
import { EMOTIONS, TEXTURES, ATMOSPHERES, zeros, clamp, round, top } from "./scent-scales.js";
import { embed } from "./embedder.js";
import { readNarrative, semanticScores, addTo } from "./narrative-reader.js";

export { readNarrative, semanticScores };

/* ---------- Analysis ---------- */

const OPPOSED = [["joy", "melancholy", "bittersweet"], ["joy", "longing", "happy, with someone missing"], ["romance", "longing", "love with an ache in it"], ["comfort", "solitude", "comfort and loneliness at once"], ["romance", "solitude", "closeness and distance at once"], ["calm", "longing", "calm on the surface, restless underneath"], ["confidence", "melancholy", "strength and sadness together"], ["playfulness", "longing", "lighthearted but aching"]];

const norm = obj => { const m = Math.max(...Object.values(obj), 1e-9); return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, clamp(v / m)])); };

// anchors: data/semantic-anchors.json's .anchors. useModel false skips the semantic layer.
export async function analyzeMemory(text, anchors, { useModel = true } = {}) {
  const nar = readNarrative(text);
  const missing = [];

  let sem = null, vector = null;
  if (useModel) {
    try {
      const texts = [nar.clean, ...nar.clauses.map(c => c.text)].slice(0, 9);
      const vecs = await embed(texts);
      vector = vecs[0];
      // Whole memory plus each clause, weighted like the narrative reader
      const pool = (group) => {
        const acc = {}; let wsum = 0;
        vecs.forEach((v, i) => {
          const w = i === 0 ? 1.5 : (nar.clauses[i - 1]?.weight || 1);
          addTo(acc, semanticScores(v, anchors[group]).scores, w); wsum += w;
        });
        return Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, v / wsum]));
      };
      sem = { emotions: pool("emotions"), atmospheres: pool("atmospheres"), textures: pool("textures"), spread: semanticScores(vector, anchors.emotions).spread };
    } catch (err) {
      missing.push("a reading of the memory as a whole (it didn't load, so only its details were used)");
    }
  } else missing.push("a reading of the memory as a whole (turned off)");

  // Emotions: the central event first, then named feelings, then the semantic read
  const parts = [];
  if (nar.event) parts.push([norm(nar.eventEmo), .45]);
  // Only feelings about the moment are scaled up to full strength; a feeling that only
  // describes something else ("a job that made me miserable") keeps its small weight.
  const lexPos = Object.fromEntries(Object.entries(nar.lex).map(([k, v]) => [k, Math.max(0, v)]));
  if (nar.lexHits || Object.values(lexPos).some(v => v > 0)) parts.push([nar.lexHits ? norm(lexPos) : lexPos, nar.event ? .25 : .5]);
  if (sem) parts.push([sem.emotions, nar.event ? .3 : nar.lexHits ? .5 : 1]);
  const emotions = zeros(EMOTIONS);
  const wsum = parts.reduce((s, [, w]) => s + w, 0) || 1;
  parts.forEach(([v, w]) => addTo(emotions, v, w / wsum));
  // Negated feelings pull their emotion down
  Object.entries(nar.lex).forEach(([k, v]) => { if (v < 0) emotions[k] = clamp(emotions[k] + v * .5); });
  EMOTIONS.forEach(k => { emotions[k] = round(clamp(emotions[k])); });

  const blendGroup = (keys, lexical, semantic, wl) => {
    const out = zeros(keys);
    const hasLex = Object.values(lexical).some(v => v > 0);
    keys.forEach(k => { out[k] = round(clamp(hasLex ? wl * clamp(lexical[k]) + (1 - wl) * (semantic?.[k] || 0) : (semantic?.[k] || 0) * .8)); });
    return out;
  };
  const atmospheres = blendGroup(ATMOSPHERES, nar.atm, sem?.atmospheres, .7);
  const textures = blendGroup(TEXTURES, nar.tex, sem?.textures, .6);

  // Sensory scales, from the scene plus how the feelings run warm or cool
  const s = nar.sens;
  const e = emotions;
  const sensory = {
    temperature: clamp(.5 + (s.temperature || 0) + (nar.event?.temp || 0) + .2 * (e.comfort + e.romance + e.sensuality) / 3 - .25 * (e.melancholy + e.solitude) / 2),
    sweetness: clamp(.35 + (s.sweetness || 0) + .3 * (e.playfulness + e.comfort) / 2 - .2 * e.melancholy + .2 * textures.gourmand),
    freshness: clamp(.45 + (s.freshness || 0) + .2 * (atmospheres.nature + atmospheres.seaside) / 2 - .2 * atmospheres.domestic),
    brightness: clamp(.5 + (s.brightness || 0) + .2 * (e.joy + e.playfulness) / 2 - .25 * (e.melancholy + e.mystery) / 2),
    density: clamp(.4 + .25 * (e.comfort + e.sensuality) / 2 + .15 * atmospheres.night - .15 * textures.airy),
    wetness: clamp(.2 + (s.wetness || 0)),
    intensity: nar.intensity,
  };
  Object.keys(sensory).forEach(k => { sensory[k] = round(sensory[k]); });
  const sensoryKnown = ["temperature", "brightness", "intensity", "density", "sweetness", ...(s.wetness ? ["wetness"] : []), ...(s.freshness ? ["freshness"] : [])];

  // How much there is to go on
  const words = nar.clean.split(/\s+/).length;
  // People and smells count as evidence too: "my dad's old leather jacket" is short but
  // specific. A short memory needs some evidence; a longer one can rest on the semantic read.
  const evidence = (nar.event ? 2 : 0) + nar.lexHits + nar.places.length + nar.weather.length + nar.company.length + Object.keys(nar.notes).length;
  const ambiguous = words < 3 || (evidence === 0 && (words < 6 || !vector));
  if (ambiguous) EMOTIONS.forEach(k => { emotions[k] = round(emotions[k] * .6); });

  // Contradictions and complexity (only when there is enough to read)
  const contradictions = ambiguous ? [] : OPPOSED.filter(([a, b]) => emotions[a] >= .4 && emotions[b] >= .4).map(([a, b, label]) => ({ between: [a, b], label }));
  if (nar.negatedFeelings.length) contradictions.push({ between: [], label: `you said it wasn't ${nar.negatedFeelings.join(" or ")}` });

  const ranked = top(emotions, 6, .2);
  const primary = ranked.slice(0, 2).map(([k, v]) => ({ emotion: k, score: v }));
  const secondary = ranked.slice(2, 5).map(([k, v]) => ({ emotion: k, score: v }));

  if (!nar.event) missing.push("a central event (we read the mood from your words instead)");
  if (!nar.places.length && !nar.weather.length) missing.push("a place or the weather");
  if (!Object.keys(nar.notes).length) missing.push("a smell you remember");
  if (ambiguous) missing.push("enough detail to be sure (the match is a looser read)");

  return {
    input: nar.clean,
    primaryEmotions: primary,
    secondaryEmotions: secondary,
    contradictions,
    centralEvent: nar.event ? { label: nar.event.label, said: nar.event.said, significance: nar.event.significance } : null,
    environment: { places: nar.places, weather: nar.weather, headingHome: nar.destinationHome },
    sensoryAssociations: { textures: top(textures, 4, .25).map(([k, v]) => ({ texture: k, score: v })), smells: Object.keys(nar.notes) },
    social: { company: nar.company, intimacy: nar.intimacy },
    intensity: sensory.intensity,
    temperature: sensory.temperature,
    progression: nar.progression,
    explicit: nar.explicit,
    inferred: nar.inferred,
    desiredNotes: Object.entries(nar.notes).map(([note, weight]) => ({ note, weight })),
    ambiguous,
    missing,
    profile: {
      emotions, sensory, sensoryKnown, textures, atmospheres, notes: nar.notes, vector,
      confidence: {
        emotions: clamp(.35 + (nar.event ? .35 : 0) + Math.min(.3, nar.lexHits * .1) + (sem ? .15 : 0)) * (ambiguous ? .6 : 1),
        sensory: .7,
        textures: (nar.places.length + nar.weather.length) ? .8 : sem ? .45 : .2,
        atmospheres: (nar.places.length + nar.weather.length) ? .9 : sem ? .5 : .2,
        semantic: vector ? (ambiguous ? .5 : 1) : 0,
        notes: Object.keys(nar.notes).length ? 1 : 0,
        genre: 0,
      },
    },
  };
}
