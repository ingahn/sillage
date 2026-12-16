// The recommendation pipeline shared by Describe a memory and Music match.
//   1. analysis (js/analyze-memory.js or js/analyze-song.js) gives a scent profile
//   2. score every perfume: weighted numeric similarity plus semantic similarity
//   3. keep the 20 best
//   4. rerank them for nuance and sensory fit, and penalize contradictions
//   5. pick three distinct perfumes: the closest overall, the emotional reading,
//      and the atmospheric or narrative reading
// Everything is deterministic: the same input always gives the same three.
import { EMOTIONS, SENSORY, TEXTURES, ATMOSPHERES, NOTE_LEXICON, clamp, round, top } from "./scent-scales.js";
import { dot } from "./embedder.js";
import { getLens } from "./interpretation.js";

// How much each part of the profile counts before confidence is applied
export const BASE_WEIGHTS = {
  memory: { emotions: .34, sensory: .16, textures: .14, atmospheres: .14, semantic: .14, notes: .08 },
  song: { emotions: .34, sensory: .24, textures: .14, atmospheres: .14, semantic: .06, notes: .08 },
};
export const GENRE_MAX = .03;
const HUB_STRENGTH = 1; // genre never counts for more than 3% of the initial score

// A small, honest genre nudge: which note families a genre's listeners tend toward
const GENRE_STYLES = [
  [/hip-hop|rap|trap|drill/i, ["warm-spicy", "woody"]], [/r&b|soul|funk/i, ["sweet", "woody"]], [/dance|electronic|house|techno/i, ["warm-spicy", "fresh"]],
  [/metal|punk|rock|grunge/i, ["woody", "warm-spicy"]], [/alternative|indie|folk|singer/i, ["woody", "fresh"]], [/country/i, ["woody", "sweet"]],
  [/jazz|blues/i, ["warm-spicy", "woody"]], [/classical|opera|soundtrack/i, ["floral", "woody"]], [/latin|reggae|afro/i, ["sweet", "fresh"]], [/pop/i, ["sweet", "floral"]],
];

const cosine = (a, b, keys) => {
  let ab = 0, aa = 0, bb = 0;
  keys.forEach(k => { const x = a[k] || 0, y = b[k] || 0; ab += x * y; aa += x * x; bb += y * y; });
  return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
};

// Distinctiveness: how far above the collection's average a perfume sits on the
// dimensions the input emphasizes (a z-score weighted by the input), squashed to 0 to 1.
// Plain cosine alone favors perfumes that are a little of everything.
function groupStats(db, group, keys) {
  db.stats = db.stats || {};
  if (db.stats[group]) return db.stats[group];
  const st = {};
  keys.forEach(k => {
    const v = db.profiles.map(p => p.editorial[group][k]);
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    st[k] = { m, sd: Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length) || 1 };
  });
  return (db.stats[group] = st);
}
function distinct(inp, per, keys, st) {
  const w = keys.map(k => Math.max(0, inp[k] || 0) ** 2), sum = w.reduce((a, b) => a + b, 0);
  if (!sum) return 0;
  const z = keys.reduce((acc, k, i) => acc + w[i] / sum * ((per[k] - st[k].m) / st[k].sd), 0);
  // ...minus how strongly it stands out on feelings the input doesn't have
  const top = Math.max(...keys.map(k => inp[k] || 0)) || 1;
  const u = keys.map(k => 1 - (inp[k] || 0) / top), usum = u.reduce((a, b) => a + b, 0) || 1;
  const off = keys.reduce((acc, k, i) => acc + u[i] / usum * Math.max(0, (per[k] - st[k].m) / st[k].sd), 0);
  return 1 / (1 + Math.exp(-1.6 * (z - .5 * off)));
}
// Shape match: correlation between the two profiles, so a perfume that is a little of
// everything doesn't beat one that peaks where the input peaks. Mapped to 0 to 1.
function shape(a, b, keys) {
  const x = keys.map(k => a[k] || 0), y = keys.map(k => b[k] || 0);
  const mx = x.reduce((s, v) => s + v, 0) / x.length, my = y.reduce((s, v) => s + v, 0) / y.length;
  let num = 0, dx = 0, dy = 0;
  x.forEach((v, i) => { num += (v - mx) * (y[i] - my); dx += (v - mx) ** 2; dy += (y[i] - my) ** 2; });
  return dx && dy ? (num / Math.sqrt(dx * dy) + 1) / 2 : .5;
}
const groupSim = (inp, per, keys, st) => .2 * cosine(inp, per, keys) + .4 * shape(inp, per, keys) + .4 * distinct(inp, per, keys, st);

// Hubness: some perfumes (broad blends) sit close to almost any input and would win
// for everything. Each perfume is scored once against a balanced set of synthetic
// inputs (every single dimension and every pair), and how far its average sits above
// the collection's average is subtracted from its match, as in CSLS retrieval.
function hubness(db, group, keys) {
  db.hub = db.hub || {};
  if (db.hub[group]) return db.hub[group];
  const st = groupStats(db, group, keys);
  const queries = [];
  keys.forEach((a, i) => {
    queries.push({ [a]: 1 });
    keys.slice(i + 1).forEach(b => { queries.push({ [a]: 1, [b]: .6 }); queries.push({ [a]: .6, [b]: 1 }); });
  });
  const raw = db.profiles.map(p => queries.reduce((sum, q) => sum + groupSim(q, p.editorial[group], keys, st), 0) / queries.length);
  const mean = raw.reduce((a, b) => a + b, 0) / raw.length;
  return (db.hub[group] = Object.fromEntries(db.profiles.map((p, i) => [p.id, raw[i] - mean])));
}

// Sensory scales: closeness on each known scale, extreme readings matter more
function sensorySim(inp, known, per) {
  let s = 0, w = 0;
  known.forEach(k => {
    if (inp[k] === undefined || per[k] === undefined) return;
    const wk = .5 + Math.abs(inp[k] - .5);
    s += wk * (1 - Math.abs(inp[k] - per[k])); w += wk;
  });
  return w ? s / w : 0;
}

const noteAccords = n => NOTE_LEXICON.filter(r => r.re.test(n.toLowerCase())).map(r => r.acc);
function notesSim(wanted, perfume) {
  const entries = Object.entries(wanted || {});
  if (!entries.length) return 0;
  const accs = new Set(perfume.facts.accords);
  const notes = perfume.facts.notes.map(n => n.toLowerCase());
  let s = 0, w = 0;
  entries.forEach(([n, wt]) => {
    const exact = notes.includes(n.toLowerCase());
    const family = noteAccords(n).some(a => accs.has(a));
    s += wt * (exact ? 1 : family ? .5 : 0); w += wt;
  });
  return s / w;
}

function genreAffinity(genre, perfumeFacts) {
  const row = GENRE_STYLES.find(([re]) => re.test(genre || ""));
  if (!row) return null;
  return perfumeFacts.styles.filter(s => row[1].includes(s)).length / perfumeFacts.styles.length;
}

// Every perfume's similarity to the profile, part by part
function similarities(profile, db) {
  const semRaw = profile.vector ? db.profiles.map(p => dot(profile.vector, db.embeddings[p.id])) : null;
  const lo = semRaw ? Math.min(...semRaw) : 0, hi = semRaw ? Math.max(...semRaw) : 1;
  const stE = groupStats(db, "emotions", EMOTIONS), stT = groupStats(db, "textures", TEXTURES), stA = groupStats(db, "atmospheres", ATMOSPHERES);
  const hE = hubness(db, "emotions", EMOTIONS), hT = hubness(db, "textures", TEXTURES), hA = hubness(db, "atmospheres", ATMOSPHERES);
  const adj = (v, h) => clamp(v - HUB_STRENGTH * h);
  return db.profiles.map((p, i) => ({
    p,
    sims: {
      emotions: adj(groupSim(profile.emotions, p.editorial.emotions, EMOTIONS, stE), hE[p.id]),
      sensory: sensorySim(profile.sensory, profile.sensoryKnown, p.editorial.sensory),
      textures: adj(groupSim(profile.textures, p.editorial.textures, TEXTURES, stT), hT[p.id]),
      atmospheres: adj(groupSim(profile.atmospheres, p.editorial.atmospheres, ATMOSPHERES, stA), hA[p.id]),
      semantic: semRaw ? (semRaw[i] - lo) / ((hi - lo) || 1) : 0,
      notes: notesSim(profile.notes, p),
      genre: profile.genre ? genreAffinity(profile.genre, db.facts[p.id]) : null,
    },
  }));
}

// Weights after the lens, feedback tuning and confidence: missing or unsure parts give
// their weight to the rest. multipliers: { group: factor }, from the lens and tuning.
export function effectiveWeights(kind, confidence, multipliers = {}) {
  const base = BASE_WEIGHTS[kind];
  const raw = Object.fromEntries(Object.entries(base).map(([k, w]) => [k, w * (multipliers[k] ?? 1) * (confidence[k] ?? 0)]));
  const sum = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(Object.entries(raw).map(([k, w]) => [k, w / sum]));
}

function initialScore(sims, weights, useGenre) {
  let core = 0;
  for (const [k, w] of Object.entries(weights)) core += w * sims[k];
  if (useGenre && sims.genre !== null) return { score: (1 - GENRE_MAX) * core + GENRE_MAX * sims.genre, core };
  return { score: core, core };
}

// Rerank: nuance, sensory fit and contradictions
function rerank(c, profile, analysis) {
  const e = profile.emotions, pe = c.p.editorial.emotions, ps = c.p.editorial.sensory, pa = c.p.editorial.atmospheres;
  const notes = [];
  let bonus = 0, penalty = 0;

  // Secondary feelings: does it also carry the quieter emotions?
  const secondary = (analysis.secondaryEmotions || []).filter(x => x.score >= .2);
  if (secondary.length) {
    const cover = secondary.reduce((s, x) => s + Math.min(1, pe[x.emotion] / (x.score || 1)), 0) / secondary.length;
    bonus += .03 * cover; if (cover > .6) notes.push(`also carries ${secondary.map(x => x.emotion).join(", ")}`);
  }
  // The two sensory scales the input is most decided about
  const salient = (profile.sensoryKnown || []).map(k => [k, Math.abs((profile.sensory[k] ?? .5) - .5)]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 2);
  salient.forEach(([k]) => { const fit = 1 - Math.abs(profile.sensory[k] - ps[k]); bonus += .025 * fit; });
  // Notes named in a smell
  const named = Object.entries(profile.notes || {}).filter(([, w]) => w >= .8).map(([n]) => n.toLowerCase());
  const hit = c.p.facts.notes.filter(n => named.includes(n.toLowerCase()));
  if (hit.length) { bonus += Math.min(.08, .04 * hit.length); notes.push(`has the ${hit.join(" and ")} you named`); }
  // The main atmosphere
  const mainAtm = top(profile.atmospheres, 1, .4)[0]?.[0];
  if (mainAtm && top(pa, 3, .25).some(([k]) => k === mainAtm)) { bonus += .03; notes.push(`shares its ${mainAtm} atmosphere`); }

  // Contradictions
  const dT = Math.abs((profile.sensory.temperature ?? .5) - ps.temperature);
  if (profile.sensoryKnown?.includes("temperature") && dT > .25) { penalty += (dT - .25) * .6; notes.push(`temperature clash (${round(dT, 2)})`); }
  const sad = (e.melancholy + e.solitude + e.longing) / 3, bright = (pe.playfulness + pe.joy) / 2;
  if (sad > .4 && bright > .6 && pe.melancholy < .2 && pe.longing < .2) { penalty += .08; notes.push("too cheerful for a sad input"); }
  const happy = (e.joy + e.playfulness) / 2;
  if (happy > .55 && (pe.melancholy + pe.mystery) / 2 > .5 && pe.joy < .25) { penalty += .06; notes.push("too dark for a happy input"); }
  if ((profile.sensory.intensity ?? .5) < .35 && ps.projection > .8) { penalty += .05; notes.push("too loud for a quiet input"); }
  if (e.solitude > .4 && e.comfort < .3 && pa.domestic > .6 && pe.comfort > .7) { penalty += .06; notes.push("cozy-at-home comfort the input doesn't have"); }
  const raw = analysis.profile.sensory;
  if (raw.density !== undefined && raw.density < .25 && ps.density > .7) { penalty += .05; notes.push("much heavier than the input"); }
  if (raw.density !== undefined && raw.density > .75 && ps.density < .3) { penalty += .04; notes.push("much sheerer than the input"); }
  if (profile.sensoryKnown?.includes("sweetness") && profile.sensory.sweetness < .3 && ps.sweetness > .8) { penalty += .05; notes.push("much sweeter than the input"); }

  return { bonus, penalty, final: c.initial + bonus - penalty, notes };
}

// How alike two perfumes are, so the three picks stay distinct
function overlap(a, b, db) {
  const sem = dot(db.embeddings[a.id], db.embeddings[b.id]);
  const na = new Set(a.facts.notes.map(n => n.toLowerCase())), nb = b.facts.notes.map(n => n.toLowerCase());
  const jac = nb.filter(n => na.has(n)).length / (new Set([...na, ...nb]).size || 1);
  return Math.max(clamp((sem - .4) / .5), jac);
}

const byScore = key => (x, y) => y[key] - x[key] || x.p.id.localeCompare(y.p.id);

// Memories and songs use the whole 0 to 1 range on sensory scales, while perfumes,
// being blends, sit closer to the middle. Map the input onto the range the perfumes
// actually span (their 5th to 95th percentile) so "cold" means "the coldest perfumes".
function sensoryRange(db) {
  if (db.range) return db.range;
  db.range = Object.fromEntries(SENSORY.map(k => {
    const v = db.profiles.map(p => p.editorial.sensory[k]).sort((a, b) => a - b);
    return [k, [v[Math.floor(v.length * .05)], v[Math.floor(v.length * .95)]]];
  }));
  return db.range;
}
export function calibrateSensory(sensory, db) {
  const range = sensoryRange(db);
  return Object.fromEntries(Object.entries(sensory).map(([k, v]) => [k, range[k] ? round(range[k][0] + v * (range[k][1] - range[k][0])) : v]));
}

// How each secondary reading values a candidate (after the lead pick)
const FACET_VALUE = {
  emotional: c => .65 * c.sims.emotions + .35 * c.final,
  // The setting is felt through texture as much as place
  atmospheric: c => .3 * c.sims.atmospheres + .35 * c.sims.textures + .1 * c.sims.semantic + .25 * c.final,
  sonic: c => .4 * c.sims.sensory + .35 * c.sims.textures + .25 * c.final,
  semantic: c => .5 * c.sims.semantic + .15 * c.sims.textures + .35 * c.final,
};

// Multiply two sets of group factors
const combine = (...ms) => ms.reduce((acc, m) => { Object.entries(m || {}).forEach(([k, v]) => { acc[k] = (acc[k] ?? 1) * v; }); return acc; }, {});

// db: { profiles: [...], embeddings: { id: vector }, facts: { id: perfume } } (see buildScentDb)
// options.lens: an id from js/interpretation.js (default "overall")
// options.tuning: group factors learned from feedback on this device (tuningFrom)
export function recommend(kind, analysis, db, options = {}) {
  const lens = getLens(kind, options.lens);
  const profile = { ...analysis.profile, sensory: calibrateSensory(analysis.profile.sensory, db) };
  // A lens can't lead with something the input doesn't have (no preview, no meaningful title)
  const lensLimited = !!lens.needs && !((profile.confidence[lens.needs] ?? 0) > .15);
  const multipliers = combine(lensLimited ? {} : lens.weights, options.tuning);
  const weights = effectiveWeights(kind, profile.confidence, multipliers);
  const useGenre = kind === "song" && !!profile.genre;
  const scored = similarities(profile, db).map(c => {
    const s = initialScore(c.sims, weights, useGenre);
    return { ...c, initial: s.score };
  });
  const candidates = scored.sort(byScore("initial")).slice(0, 20);
  candidates.forEach(c => Object.assign(c, rerank(c, profile, analysis)));
  candidates.sort(byScore("final"));

  // The second and third picks come from candidates without a strong contradiction
  const clean = candidates.filter(c => c.penalty <= .06);
  const pickable = clean.length >= 3 ? clean : candidates;
  const picked = [];
  const choose = (role, value) => {
    const pool = (picked.length ? pickable : candidates).filter(c => !picked.some(p => p.c.p.id === c.p.id)).map(c => {
      const sim = Math.max(0, ...picked.map(p => overlap(c.p, p.c.p, db)));
      return { c, v: value(c) - .25 * sim };
    }).sort((x, y) => y.v - x.v || x.c.p.id.localeCompare(y.c.p.id));
    if (pool[0]) picked.push({ role, c: pool[0].c, roleScore: pool[0].v });
  };
  choose("overall", c => c.final);
  // A secondary facet the input has nothing for falls back to the next one
  const needs = { semantic: "semantic", sonic: "sensory" };
  const usable = f => !needs[f] || (profile.confidence[needs[f]] ?? 0) > .15;
  const facets = [...lens.secondary.filter(usable), ...["emotional", "atmospheric", "sonic", "semantic"].filter(f => usable(f) && !lens.secondary.includes(f) && (kind === "song" || f !== "sonic"))];
  facets.slice(0, 2).forEach(f => choose(f, FACET_VALUE[f]));

  return {
    lens: lens.id, lensLimited, multipliers, weights, useGenre, total: db.profiles.length,
    candidates: candidates.map((c, i) => ({ rank: i + 1, id: c.p.id, initial: round(c.initial), final: round(c.final), bonus: round(c.bonus), penalty: round(c.penalty), sims: Object.fromEntries(Object.entries(c.sims).map(([k, v]) => [k, v === null ? null : round(v)])), notes: c.notes })),
    picks: picked.map(({ role, c, roleScore }) => ({ role, id: c.p.id, profile: c.p, perfume: db.facts[c.p.id], final: round(c.final), roleScore: round(roleScore), sims: c.sims, notes: c.notes })),
  };
}

// Builds the db object from the three data files
export function buildScentDb(perfumes, profilesFile, embeddingsFile) {
  const facts = Object.fromEntries(perfumes.map(p => [p.id, p]));
  const profiles = profilesFile.perfumes.filter(p => facts[p.id] && embeddingsFile.vectors[p.id]);
  return { profiles, embeddings: embeddingsFile.vectors, facts };
}
