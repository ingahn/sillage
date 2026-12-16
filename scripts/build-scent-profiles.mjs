// Builds the shared fragrance database for the memory and music matchers.
//   npm run profiles
// Reads  data/perfumes.json (facts plus Sillage's tags) and js/profiles.js (nicknames)
// Writes data/scent-profiles.json    every perfume on the standard scales
//        data/scent-embeddings.json  one semantic embedding per perfume
//        data/semantic-anchors.json  embeddings of the prototype sentences
// Hand corrections go in data/profile-overrides.json: { "perfume-id": { "emotions": { "joy": 0.2 } } }
import fs from "node:fs";
import { pipeline } from "@huggingface/transformers";
import { EMOTIONS, SENSORY, TEXTURES, ATMOSPHERES, NOTE_LEXICON, WORDS, accordsFor, zeros, clamp, round, top } from "../js/scent-scales.js";
import { ANCHORS } from "../js/semantic-anchors.js";
import { PROFILES } from "../js/profiles.js";
import { semanticScores } from "../js/narrative-reader.js";

export const MODEL = "Xenova/all-MiniLM-L6-v2";
const perfumes = JSON.parse(fs.readFileSync("data/perfumes.json", "utf8"));
const overrides = fs.existsSync("data/profile-overrides.json") ? JSON.parse(fs.readFileSync("data/profile-overrides.json", "utf8")) : {};

// Sillage's existing tags, read as gentle priors on top of what the notes say
const VIBE_EMO = {
  clean: { calm: .7, comfort: .3 }, cozy: { comfort: .9, nostalgia: .4, calm: .4 },
  playful: { playfulness: .9, joy: .8 }, elegant: { confidence: .6, mystery: .4, romance: .3, calm: .3 },
  bold: { confidence: .9, mystery: .4 }, sexy: { sensuality: .9, romance: .5, mystery: .3 },
};
const SEASON_ATM = { summer: { sunlit: .7, seaside: .3 }, winter: { wintry: .8, night: .2 }, fall: { rainy: .4, nature: .3, domestic: .2 }, spring: { garden: .7, sunlit: .3 } };
const OCCASION_ATM = { date: { night: .4 }, event: { nightlife: .7, night: .4 }, work: { urban: .5 }, everyday: { domestic: .2, urban: .2 } };
const PROJECTION = { light: .2, moderate: .5, strong: .85 };

function noteRows(note) { return NOTE_LEXICON.filter(r => r.re.test(note.toLowerCase())); }

// 60% the strongest note, 40% the average across all notes
function blendGroup(keys, perNote) {
  const out = zeros(keys);
  keys.forEach(k => {
    const vals = perNote.map(v => v[k] || 0);
    const max = Math.max(0, ...vals), mean = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
    out[k] = .6 * max + .4 * mean;
  });
  return out;
}
const maxOf = (keys, objs) => Object.fromEntries(keys.map(k => [k, Math.max(0, ...objs.map(o => o[k] || 0))]));
const mix = (keys, a, b, wa) => Object.fromEntries(keys.map(k => [k, round(clamp(wa * a[k] + (1 - wa) * b[k]))]));

function profileFor(p) {
  const rows = p.notes.map(noteRows);
  const pick = (field, keys) => rows.map(rs => maxOf(keys, rs.map(r => r[field] || {})));

  // Sensory: average over the notes that say something about each scale
  const sensory = {};
  SENSORY.forEach(k => {
    const vals = rows.flatMap(rs => rs.map(r => r.s?.[k]).filter(v => v !== undefined));
    sensory[k] = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : .5;
  });
  if (p.styles.includes("fresh")) sensory.freshness += .08;
  if (p.styles.includes("sweet")) sensory.sweetness += .08;
  if (p.styles.includes("warm-spicy")) sensory.temperature += .08;
  sensory.projection = PROJECTION[p.strength];
  sensory.intensity = .3 + (p.vibes.includes("bold") ? .2 : 0) + (p.vibes.includes("sexy") ? .1 : 0) + (p.strength === "strong" ? .2 : p.strength === "light" ? -.1 : 0) + sensory.density * .2;
  SENSORY.forEach(k => { sensory[k] = round(clamp(sensory[k])); });

  const vibePrior = maxOf(EMOTIONS, p.vibes.map(v => VIBE_EMO[v] || {}));
  const emotions = mix(EMOTIONS, blendGroup(EMOTIONS, pick("e", EMOTIONS)), vibePrior, .7);
  const textures = mix(TEXTURES, blendGroup(TEXTURES, pick("t", TEXTURES)), zeros(TEXTURES), 1);
  const seasonal = p.seasons.length < 4 ? p.seasons.map(s => SEASON_ATM[s]) : [];
  const atmPrior = maxOf(ATMOSPHERES, [...seasonal, ...p.occasions.map(o => OCCASION_ATM[o])]);
  const atmospheres = mix(ATMOSPHERES, blendGroup(ATMOSPHERES, pick("a", ATMOSPHERES)), atmPrior, .75);

  const ov = overrides[p.id] || {};
  Object.assign(emotions, ov.emotions); Object.assign(sensory, ov.sensory);
  Object.assign(textures, ov.textures); Object.assign(atmospheres, ov.atmospheres);

  const nick = PROFILES[p.id]?.nick || "";
  const smells = PROFILES[p.id]?.smells || "";
  const e = top(emotions, 3).map(([k]) => WORDS[k]);
  const t = top(textures, 2).map(([k]) => WORDS[k]);
  const a = top(atmospheres, 2).map(([k]) => WORDS[k]);
  return {
    id: p.id,
    facts: { name: p.name, brand: p.brand, notes: p.notes, accords: accordsFor(p.notes), strength: p.strength, projection: sensory.projection },
    editorial: {
      emotions, sensory, textures, atmospheres,
      aesthetics: aestheticsFor(emotions, sensory, textures, atmospheres),
      narrative: `${p.blurb}${smells ? ` Smells like ${smells}.` : ""}`,
      nickname: nick,
      reads: { emotions: e, textures: t, atmospheres: a },
    },
  };
}

// A couple of aesthetic labels, from the strongest combinations of scales
function aestheticsFor(e, s, t, a) {
  const score = {
    "clean minimalist": (t.airy + e.calm + s.freshness) / 3,
    "gourmand sweetheart": (t.gourmand + e.playfulness + s.sweetness) / 3,
    "dark academia": (t.powdery + e.nostalgia + e.mystery + (a.rainy || 0)) / 4,
    "coastal": (a.seaside + t.watery + t.mineral) / 3,
    "cottagecore": (a.garden + t.green + e.nostalgia) / 3,
    "after-dark glamour": (Math.max(a.night, a.nightlife) + e.sensuality + e.confidence) / 3,
    "soft romantic": (e.romance + t.velvety + t.powdery) / 3,
    "sun-drunk and carefree": (a.sunlit + e.joy + e.playfulness) / 3,
    "earthy and grounded": (t.earthy + e.calm + a.nature) / 3,
    "cozy homebody": (a.domestic + e.comfort + t.creamy) / 3,
    "smoke and ritual": (t.smoky + t.resinous + e.mystery) / 3,
  };
  return top(score, 2, 0).map(([k]) => k);
}

// The text each perfume is embedded from: Sillage's own words plus the facts
function embedText(p, prof) {
  const r = prof.editorial.reads;
  return `${p.name}${prof.editorial.nickname ? `, ${prof.editorial.nickname}` : ""}. ${prof.editorial.narrative} Notes of ${p.notes.join(", ")}. ` +
    `It feels like ${r.emotions.join(", ")}. ${r.textures.join(" and ")} texture, evoking ${r.atmospheres.join(" and ")}.`;
}

const profiles = perfumes.map(profileFor);

const embed = await pipeline("feature-extraction", MODEL, { dtype: "q8" });
const vec = async texts => (await embed(texts, { pooling: "mean", normalize: true })).tolist().map(v => v.map(x => round(x, 4)));

// One anchor per dimension: the normalized average of its prototype sentences
const anchors = {};
for (const [group, dims] of Object.entries(ANCHORS)) {
  anchors[group] = {};
  for (const [dim, sentences] of Object.entries(dims)) {
    const vs = await vec(sentences);
    const avg = vs[0].map((_, i) => vs.reduce((s, v) => s + v[i], 0) / vs.length);
    const n = Math.hypot(...avg);
    anchors[group][dim] = avg.map(x => round(x / n, 4));
  }
}

// Emotions: blend the note reading with a semantic reading of the perfume's own
// description, then rescale each emotion across the collection so the most
// melancholy perfume we carry reads as fully melancholy (relative, not absolute).
const narratives = await vec(perfumes.map(p => `${p.name}. ${p.blurb} ${PROFILES[p.id]?.smells ? `Smells like ${PROFILES[p.id].smells}.` : ""}`));
profiles.forEach((prof, i) => {
  const sem = semanticScores(narratives[i], anchors.emotions).scores;
  EMOTIONS.forEach(k => { prof.editorial.emotions[k] = .5 * prof.editorial.emotions[k] + .5 * sem[k]; });
});
EMOTIONS.forEach(k => {
  const vals = profiles.map(p => p.editorial.emotions[k]).sort((a, b) => a - b);
  const ceiling = vals[vals.length - 1] || 1;
  profiles.forEach(p => { p.editorial.emotions[k] = round(clamp(p.editorial.emotions[k] / ceiling)); });
});
profiles.forEach(prof => {
  prof.editorial.reads.emotions = top(prof.editorial.emotions, 3).map(([k]) => WORDS[k]);
  const ov = overrides[prof.id]?.emotions; if (ov) Object.assign(prof.editorial.emotions, ov);
});

fs.writeFileSync("data/scent-profiles.json", JSON.stringify({
  about: "Generated by scripts/build-scent-profiles.mjs. facts come from data/perfumes.json and each note's accord. editorial is Sillage's interpretation, on the 0 to 1 scales described in js/scent-scales.js.",
  scales: { emotions: EMOTIONS, sensory: SENSORY, textures: TEXTURES, atmospheres: ATMOSPHERES },
  perfumes: profiles,
}, null, 1));

const texts = perfumes.map((p, i) => embedText(p, profiles[i]));
const vectors = await vec(texts);
fs.writeFileSync("data/scent-embeddings.json", JSON.stringify({ model: MODEL, dims: vectors[0].length, vectors: Object.fromEntries(perfumes.map((p, i) => [p.id, vectors[i]])) }));

fs.writeFileSync("data/semantic-anchors.json", JSON.stringify({ model: MODEL, anchors }));
console.log(`Profiled ${profiles.length} perfumes, embedded ${vectors.length}, anchors for ${Object.keys(anchors).join(", ")}.`);
