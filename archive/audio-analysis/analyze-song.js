// Song analyzer: reads one specific track, not its artist's genre.
// What it uses, all from Apple's public catalog for that track:
//   the 30 second preview, measured in the browser (js/audio-features.js),
//   the title and album name (meaning, through the semantic model),
//   the release year, and the genre (which may count for at most 3% of a match).
// What it cannot know, and says so: lyrics, lyrical themes, story or meaning beyond the
// title, and anything outside the preview. It never fills those in.
import { EMOTIONS, TEXTURES, ATMOSPHERES, zeros, clamp, round, top } from "../../js/scent-scales.js";
import { embed } from "../../js/embedder.js";
import { semanticScores, readNarrative } from "../../js/narrative-reader.js";

const lerp = (x, lo, hi) => clamp((x - lo) / (hi - lo));

// Measurements to 0 to 1 readings. Ranges are set from real commercial previews
// (loud modern pop masters sit around -9 to -16 dB, solo piano near -28 dB).
export function readAudio(f) {
  const energy = lerp(f.loudnessDb, -26, -9);
  const tempo = lerp(f.tempoBpm, 65, 165);
  const bright = lerp(f.brightnessHz, 900, 3400);
  const bass = lerp(f.bassShare, .15, .8);
  const air = lerp(f.airShare, .005, .08);
  const noisy = lerp(f.noisiness, .15, .6);
  const dynamic = lerp(f.dynamicsDb, 1.5, 8);
  const busy = lerp(f.onsetsPerSecond, 1, 4.5);
  const keyLight = f.mode === "major" ? .5 + Math.min(.5, f.modeConfidence * 2) : .5 - Math.min(.5, f.modeConfidence * 2);
  const sparse = clamp(f.quietShare * 2 + (1 - busy) * .3);
  // Acoustic and organic versus electronic and compressed, an estimate from the spectrum
  const acoustic = clamp(.45 * dynamic + .35 * (1 - noisy) + .2 * (1 - bass));
  // Arousal leans on rhythm more than loudness, since almost everything is mastered loud
  const arousal = clamp(.25 * energy + .35 * tempo + .4 * busy);
  const valence = clamp(.5 * keyLight + .25 * bright + .15 * tempo + .1 * (1 - noisy));
  const rise = f.energyEndDb - f.energyStartDb;
  return { energy, tempo, bright, bass, air, noisy, dynamic, busy, keyLight, sparse, acoustic, arousal, valence, rise };
}

function audioProfile(r) {
  const { arousal: A, valence: V, bass, bright, noisy, dynamic, busy, acoustic, sparse, tempo, energy, air } = r;
  const emotions = {
    joy: V * (.4 + .6 * A),
    melancholy: (1 - V) * (1 - A * .7),
    nostalgia: acoustic * (1 - A * .5) * .8,
    romance: V * (1 - A) * (.6 + .4 * (1 - noisy)),
    sensuality: bass * (1 - bright) * clamp(1 - Math.abs(tempo - .25) * 2) * (1 - busy * .5),
    calm: (1 - A) * (1 - noisy) * (1 - energy * .5) * (.6 + .4 * V),
    confidence: .8 * A * (.6 * bass + .4 * energy) * (1 - V * .4),
    mystery: (1 - V) * (1 - bright) * (.6 + .4 * bass),
    playfulness: clamp(V * (.5 + .5 * busy) * (.5 + .5 * bright) * (.6 + .4 * tempo) * 1.5),
    longing: (1 - V) * (.5 + .5 * dynamic) * (1 - A * .5),
    comfort: V * (1 - A) * (.6 + .4 * acoustic),
    solitude: (1 - A) * (1 - V * .7) * (.4 + .6 * sparse),
  };
  const textures = {
    watery: (1 - A) * (1 - noisy) * (.4 + .6 * air),
    mineral: bright * (1 - V) * (1 - bass),
    powdery: (1 - A) * (1 - bass) * acoustic * .7,
    creamy: bass * (1 - bright) * (1 - noisy) * (1 - A * .5),
    smoky: noisy * (1 - bright) * .9 + bass * (1 - V) * .3,
    crisp: bright * busy,
    velvety: bass * (1 - noisy) * (1 - tempo * .5),
    resinous: (1 - bright) * (1 - A) * dynamic * .8,
    airy: (.5 * bright + .5 * air) * (1 - bass) * (1 - energy * .4),
    gourmand: V * bass * (1 - noisy) * .6,
    green: acoustic * bright * V,
    earthy: acoustic * (1 - bright) * .8,
  };
  const atmospheres = {
    urban: (1 - acoustic) * (.5 + .5 * bass) * (.5 + .5 * A),
    nature: acoustic * (1 - noisy) * (1 - bass * .5),
    seaside: V * bright * (1 - bass) * (1 - Math.abs(tempo - .45)) * .8,
    domestic: (1 - A) * V * acoustic * .8,
    garden: V * acoustic * bright * .8,
    sunlit: V * bright * (.5 + .5 * A),
    rainy: (1 - V) * (1 - A) * (1 - bass * .5),
    night: (1 - bright) * (.5 + .5 * bass),
    nightlife: A * bass * busy * 1.3,
    wintry: (1 - V) * bright * (1 - A) * .7 + (1 - V) * sparse * .3,
  };
  const sensory = {
    temperature: clamp(.5 + .3 * (bass - .5) + .2 * (V - .5) - .25 * (bright - .5) - .1 * (1 - A)),
    sweetness: clamp(.6 * V + .25 * (1 - noisy) - .1),
    freshness: clamp(.5 * bright + .3 * (1 - bass) + .2 * tempo),
    brightness: clamp(.6 * bright + .4 * V),
    density: clamp(.5 * bass + .3 * energy + .2 * (1 - dynamic)),
    intensity: clamp(.5 * energy + .3 * dynamic + .2 * A),
  };
  const r3 = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(clamp(v))]));
  return { emotions: r3(emotions), textures: r3(textures), atmospheres: r3(atmospheres), sensory: r3(sensory) };
}

// A title says something only if it isn't just a name or a number
const meaningfulTitle = t => t && t.replace(/\(.*?\)|\[.*?\]|feat\..*/gi, "").trim().split(/\s+/).length >= 1 && !/^(track|untitled|intro|outro|interlude)\b/i.test(t);

// song: from music.js searchSongs. features: extractFeatures() output, or null.
export async function analyzeSong(song, features, anchors, { useModel = true } = {}) {
  const missing = ["lyrics and lyrical themes (there's no licensed lyrics source, so they're left out, never guessed)", "the song's story beyond its title", "vocal delivery (not measured)"];
  const measured = [];
  const parts = {};

  let reading = null;
  if (features) {
    reading = readAudio(features);
    parts.audio = audioProfile(reading);
    measured.push(
      { what: "tempo", value: features.halfTime ? `${features.tempoBpm} BPM (a half-time feel over a ${features.pulseBpm} BPM pulse)` : `${features.tempoBpm} BPM`, sure: features.tempoConfidence > .4 },
      { what: "key", value: `${features.key} ${features.mode}`, sure: features.modeConfidence > .08 },
      { what: "energy", value: reading.energy > .66 ? "loud and full" : reading.energy > .33 ? "medium" : "soft" },
      { what: "brightness", value: reading.bright > .6 ? "bright and treble-forward" : reading.bright > .3 ? "balanced" : "dark and warm" },
      { what: "low end", value: reading.bass > .6 ? "heavy bass" : reading.bass > .3 ? "some bass" : "light bass" },
      { what: "texture", value: reading.noisy > .55 ? "gritty, noisy" : reading.acoustic > .6 ? "open and organic" : "smooth, produced" },
      { what: "movement", value: reading.rise > 3 ? "builds as it goes" : reading.rise < -3 ? "falls away as it goes" : "holds steady" },
    );
  } else missing.push("the audio preview (Apple has none for this track, so tempo, key and sound weren't measured)");
  missing.push(features ? "instrumentation (only estimated from the sound, not identified)" : "instrumentation");

  // Title and album: their meaning, and any smell words in them
  let titleVector = null, titleSem = null;
  const title = song.title || "";
  const titleRead = readNarrative(`${title}. ${song.album || ""}`);
  if (useModel && meaningfulTitle(title)) {
    try {
      [titleVector] = await embed([title]);
      const s = semanticScores(titleVector, anchors.emotions);
      titleSem = { emotions: s.scores, atmospheres: semanticScores(titleVector, anchors.atmospheres).scores, textures: semanticScores(titleVector, anchors.textures).scores, spread: s.spread };
    } catch (err) { missing.push("semantic model (it didn't load)"); }
  }
  const titleNotes = Object.fromEntries(Object.entries(titleRead.notes).map(([n]) => [n, .8]));

  // Combine: the sound carries the profile; the title tints it
  const tw = titleSem ? clamp((titleSem.spread - .02) / .08) * .25 : 0;
  const aw = parts.audio ? 1 - tw : 0;
  const mixGroup = (keys, group) => Object.fromEntries(keys.map(k => [k, round(clamp((aw * (parts.audio?.[group][k] || 0) + tw * (titleSem?.[group]?.[k] || 0)) / ((aw + tw) || 1)))]));
  const emotions = mixGroup(EMOTIONS, "emotions");
  const textures = mixGroup(TEXTURES, "textures");
  const atmospheres = mixGroup(ATMOSPHERES, "atmospheres");
  const sensory = parts.audio ? parts.audio.sensory : {};
  if (Number(song.year) && Number(song.year) < 1995) { emotions.nostalgia = round(clamp(emotions.nostalgia + .15)); }

  const ranked = top(emotions, 5, .15);
  const progression = reading && Math.abs(reading.rise) > 3 ? { from: reading.rise > 0 ? "restraint" : "fullness", to: reading.rise > 0 ? "release" : "fading out" } : null;
  const contradictions = [];
  if (reading && reading.valence > .55 && reading.keyLight < .4) contradictions.push({ label: "bright sound in a minor key" });
  if (reading && reading.arousal > .6 && emotions.melancholy > .35) contradictions.push({ label: "sad underneath, but it moves" });

  return {
    input: `${song.title} by ${song.artist}`,
    song: { title: song.title, artist: song.artist, album: song.album, year: song.year, genre: song.genre },
    measured,
    reading,
    primaryEmotions: ranked.slice(0, 2).map(([k, v]) => ({ emotion: k, score: v })),
    secondaryEmotions: ranked.slice(2, 5).map(([k, v]) => ({ emotion: k, score: v })),
    contradictions,
    progression,
    titleNotes: Object.keys(titleNotes),
    instrumentalHint: /instrumental|classical|ambient|soundtrack|score/i.test(`${song.genre} ${song.title} ${song.album}`),
    missing,
    profile: {
      emotions, textures, atmospheres, sensory,
      sensoryKnown: Object.keys(sensory),
      notes: titleNotes,
      vector: titleVector,
      genre: song.genre || "",
      confidence: {
        emotions: parts.audio ? .75 : titleSem ? .35 : 0,
        sensory: parts.audio ? .8 : 0,
        textures: parts.audio ? .55 : titleSem ? .2 : 0,
        atmospheres: parts.audio ? .55 : titleSem ? .25 : 0,
        semantic: titleVector ? tw * 2 : 0,
        notes: Object.keys(titleNotes).length ? 1 : 0,
        genre: song.genre ? 1 : 0,
      },
    },
  };
}
