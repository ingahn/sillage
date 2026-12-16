// Writes the "why this one" text for each pick. Every claim about a perfume comes from
// its real notes and its profile, and every detail about the visitor comes from words
// they actually used (or, for songs, what was measured in the preview). Nothing else.
import { NOTE_LEXICON, top } from "./scent-scales.js";

export const FEEL = {
  melancholy: "a sadness that doesn't ask to be fixed", longing: "the ache of wanting something back", solitude: "the quiet of being on your own",
  nostalgia: "the pull of a time that's already gone", comfort: "the feeling of being held", calm: "a slow, even breath",
  joy: "uncomplicated happiness", playfulness: "a grin you can't quite hide", romance: "the flush of falling for someone",
  sensuality: "warmth that stays close to the skin", confidence: "a straight-backed kind of certainty", mystery: "something left unsaid",
};
export const FEEL_SHORT = { melancholy: "melancholy", longing: "longing", solitude: "solitude", nostalgia: "nostalgia", comfort: "comfort", calm: "calm", joy: "joy", playfulness: "playfulness", romance: "romance", sensuality: "sensuality", confidence: "confidence", mystery: "mystery" };
export const TEX = {
  watery: "cool and watery", mineral: "mineral, like wet stone", powdery: "soft and powdery", creamy: "creamy and rounded", smoky: "smoky",
  crisp: "crisp", velvety: "velvety", resinous: "resinous and glowing", airy: "airy and sheer", gourmand: "almost edible",
  green: "green, like a snapped stem", earthy: "earthy",
};
export const PLACE = {
  urban: "city streets", nature: "open air and trees", seaside: "salt air and shoreline", domestic: "the inside of a home", garden: "a garden in bloom",
  sunlit: "warm light", rainy: "rain on glass", night: "the hours after dark", nightlife: "a crowded room after midnight", wintry: "cold air",
};

export const list = a => a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`;
export const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const q = s => `"${s}"`;

// A stable choice between phrasings, so the same input always reads the same way
export function pickVariant(key, n) { let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % n; }

// How strongly a note expresses one dimension, from the note lexicon
function noteStrength(note, group, dim) {
  const field = { emotions: "e", textures: "t", atmospheres: "a" }[group];
  return Math.max(0, ...NOTE_LEXICON.filter(r => r.re.test(note.toLowerCase())).map(r => r[field]?.[dim] || 0));
}
// For each dimension, the perfume note that carries it (only real, strong links)
export function claims(perfume, group, dims, min = .4) {
  const used = new Set();
  return dims.map(d => {
    const best = perfume.notes.map((n, i) => ({ n, s: noteStrength(n, group, d), i })).filter(x => x.s >= min && !used.has(x.n))
      .sort((a, b) => b.s - a.s || a.i - b.i)[0];
    if (!best) return null;
    used.add(best.n);
    return { dim: d, note: best.n };
  }).filter(Boolean);
}
// The notes that carry a dimension, strongest first
export function notesFor(perfume, group, dim, max = 2) {
  const out = perfume.notes.map((n, i) => ({ n, s: noteStrength(n, group, dim), i })).filter(x => x.s >= .4).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, max).map(x => x.n);
  return out;
}

// Dimensions the input and the perfume share, led by what matters most in the input
export function shared(inp, per, n = 2, min = .25) {
  return Object.keys(inp).filter(k => (inp[k] || 0) >= min && (per[k] || 0) >= min)
    .map(k => [k, inp[k] * per[k]]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([k]) => k);
}

// "its oakmoss feels earthy, and its sea air cool and watery"
export function textureSentence(cl) {
  if (!cl.length) return "";
  const [first, ...rest] = cl;
  return `its ${first.note} ${/(notes|flowers|petals|leaves)$/i.test(first.note) ? "feel" : "feels"} ${TEX[first.dim]}` + rest.map(c => `, and its ${c.note} ${TEX[c.dim]}`).join("");
}
const verb = (ns, one, many) => ns.length > 1 ? many : one;

/* ---------- What we read in the input ---------- */

function memoryContext(a) {
  const feel = a.primaryEmotions.map(x => FEEL_SHORT[x.emotion]);
  const bits = [];
  if (a.centralEvent) bits.push(`At the center of this memory is ${a.centralEvent.label}${a.centralEvent.label.includes(a.centralEvent.said) ? "" : ` (in your words, ${q(a.centralEvent.said)})`}, and it carries ${list(feel)}`);
  else if (feel.length) bits.push(`What comes through most is ${list(feel)}`);
  let s = bits.join(", ") + ".";
  const placeWord = x => x.label === "home" ? "home" : /(ing|ed)$/.test(x.said) ? x.label : `the ${x.said}`;
  const around = [...a.environment.weather.map(w => w.label), ...a.environment.places.map(placeWord)].slice(0, 3);
  if (around.length) s += ` ${cap(list(around))} ${around.length > 1 ? "frame" : "frames"} it.`;
  if (a.environment.headingHome) s += " You were on your way home, so this reads as the journey and not the comfort of arriving.";
  if (a.progression) s += ` It moves from ${FEEL_SHORT[a.progression.from]} toward ${FEEL_SHORT[a.progression.to]}.`;
  else if (a.contradictions.length) s += ` It holds two things at once: ${a.contradictions[0].label}.`;
  return s;
}

function songContext(a) {
  const feel = a.primaryEmotions.map(x => FEEL_SHORT[x.emotion]);
  const m = Object.fromEntries(a.measured.map(x => [x.what, x]));
  if (!a.measured.length) return `We couldn't hear "${a.song.title}" (there's no preview), so this reading leans on its title alone: ${list(feel)}.`;
  const tempo = m.tempo?.sure ? `${m.tempo.value}` : "an unhurried pulse";
  const key = m.key?.sure ? ` in ${m.key.value}` : "";
  let s = `"${a.song.title}" moves at ${tempo}${key}, ${m.energy.value} with ${m["low end"].value}, and the sound is ${m.texture.value}. That reads as ${list(feel)}.`;
  if (m.movement.value !== "holds steady") s += ` In the preview it ${m.movement.value}.`;
  if (a.contradictions.length) s += ` There's a tension in it: ${a.contradictions[0].label}.`;
  return s;
}

/* ---------- Why each pick ---------- */

export function explainPick(pick, analysis, kind) {
  const p = pick.perfume, ed = pick.profile.editorial, prof = analysis.profile;
  const key = `${analysis.input}|${p.id}|${pick.role}`;
  const emo = shared(prof.emotions, ed.emotions);
  const tex = shared(prof.textures, ed.textures, 3);
  const atm = shared(prof.atmospheres, ed.atmospheres, 1);
  const named = p.notes.filter(n => (prof.notes?.[n] || prof.notes?.[n.toLowerCase()] || 0) >= .8);
  const emoUse = emo.length ? emo : top(ed.emotions, 2).map(([k]) => k);
  let texClaims = claims(p, "textures", tex).slice(0, 2);
  if (!texClaims.length) texClaims = claims(p, "textures", top(ed.textures, 3).map(([k]) => k)).slice(0, 1);
  const texLine = textureSentence(texClaims);

  let line;
  if (pick.role === "overall") {
    line = [
      `${p.name} is the closest fit overall: ${texLine}, and underneath sits ${FEEL[emoUse[0]]}${emoUse[1] ? `, with ${FEEL_SHORT[emoUse[1]]} at the edges` : ""}.`,
      `${p.name} matches the whole of it. ${cap(texLine)}, and it settles into ${FEEL[emoUse[0]]}${emoUse[1] ? ` and ${FEEL_SHORT[emoUse[1]]}` : ""}.`,
    ][pickVariant(key, 2)];
  } else if (pick.role === "emotional") {
    const ns = notesFor(p, "emotions", emoUse[0]);
    const carriers = ns.length ? ns : p.notes.slice(0, 2);
    line = [
      `For the feeling itself: in ${p.name}, ${list(carriers)} ${verb(carriers, "holds", "hold")} ${FEEL[emoUse[0]]}${emoUse[1] ? `, and there's ${FEEL[emoUse[1]]} too` : ""}.`,
      `This one follows the emotion more than the setting. ${p.name}${/s$/i.test(p.name) ? "'" : "'s"} ${list(carriers)} ${verb(carriers, "carries", "carry")} ${FEEL[emoUse[0]]}${emoUse[1] ? `, softened by ${FEEL_SHORT[emoUse[1]]}` : ""}.`,
    ][pickVariant(key, 2)];
  } else {
    const where = atm[0] || top(ed.atmospheres, 1)[0]?.[0];
    const ns = notesFor(p, "atmospheres", where);
    const carriers = ns.length ? ns : p.notes.slice(0, 2);
    // Describe texture through notes not already named for the place
    const others = { ...p, notes: p.notes.filter(n => !carriers.includes(n)) };
    let tc = claims(others, "textures", tex).slice(0, 2);
    if (!tc.length) tc = claims(others, "textures", top(ed.textures, 3).map(([k]) => k)).slice(0, 1);
    const texLine = textureSentence(tc);
    line = [
      `For the setting: ${p.name} puts ${PLACE[where]} in the bottle, through its ${list(carriers)}${texLine ? `, and ${texLine}` : ""}.`,
      `${p.name} tells it through the surroundings. ${cap(list(carriers))} ${verb(carriers, "brings", "bring")} ${PLACE[where]}${texLine ? `, and ${texLine}` : ""}.`,
    ][pickVariant(key, 2)];
  }
  if (named.length) line += ` And it has the ${list(named)} you named.`;
  return line;
}

export function explainAll(result, analysis, kind) {
  return {
    context: kind === "song" ? songContext(analysis) : memoryContext(analysis),
    picks: result.picks.map(pk => explainPick(pk, analysis, kind)),
  };
}
