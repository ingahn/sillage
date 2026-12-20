// Recommendation regression for catalog changes. Free: the quiz matcher, the on-device
// memory reader and the song library, never Claude.
//
// runSuite gives the top three for a fixed set of quiz answers, memories and songs.
// compareRuns sets a run before a batch against a run after it and flags what a person
// should look at: perfumes that crowd unrelated inputs, and changes no new perfume explains.
// eligibility proves each new perfume can actually be recommended by every matcher.
import { findMatches, scorePerfume } from "../../js/matcher.js";
import { createAppEngine } from "../../js/engine/app-adapter.js";
import { scoreCatalog } from "../../js/engine/index.js";
import { createMemoryCatalog } from "../../js/memory-match.js";
import { matchSong } from "../../js/song-match.js";
import { readJSON, ROOT } from "../lib/fragrance-lib.mjs";
import { join } from "node:path";

export const QUIZ_CASES = {
  "fresh, clean, everyday summer, light, budget": { styles: ["fresh"], vibe: "clean", occasion: "everyday", season: "summer", strength: "light", budget: "budget", likes: [], dislikes: [] },
  "floral, elegant date in spring, mid": { styles: ["floral"], vibe: "elegant", occasion: "date", season: "spring", strength: "moderate", budget: "mid", likes: [], dislikes: [] },
  "sweet, cozy winter, budget, no coconut": { styles: ["sweet"], vibe: "cozy", occasion: "everyday", season: "winter", strength: "moderate", budget: "budget", likes: [], dislikes: ["coconut"] },
  "woody, elegant work in fall, luxury": { styles: ["woody"], vibe: "elegant", occasion: "work", season: "fall", strength: "moderate", budget: "luxury", likes: [], dislikes: [] },
  "warm-spicy, sexy winter date, strong": { styles: ["warm-spicy"], vibe: "sexy", occasion: "date", season: "winter", strength: "strong", budget: "luxury", likes: [], dislikes: [] },
  "fresh and floral, playful summer event": { styles: ["fresh", "floral"], vibe: "playful", occasion: "event", season: "summer", strength: "moderate", budget: "mid", likes: [], dislikes: [] },
  "sweet and spicy, bold fall event, loves vanilla": { styles: ["sweet", "warm-spicy"], vibe: "bold", occasion: "event", season: "fall", strength: "strong", budget: "mid", likes: ["vanilla"], dislikes: [] },
  "woody, clean spring work, light, no musk": { styles: ["woody"], vibe: "clean", occasion: "work", season: "spring", strength: "light", budget: "luxury", likes: [], dislikes: ["musk"] },
};

export const MEMORY_CASES = {
  "rainy bus after a breakup": "The ride back home on the bus on a rainy day after you just ended it with your situationship.",
  "grandmother's kitchen": "Baking cinnamon bread with my grandmother in her warm kitchen on Sunday mornings when I was little.",
  "beach sunset with friends": "Sitting on the sand with my best friends at sunset on the last day of our summer trip, salty and sunburned and laughing.",
  "first snow alone at night": "Walking alone through the first snow of the year late at night, the streets silent and the air sharp and clean.",
  "wedding dance": "Dancing barefoot at my sister's wedding under string lights while everyone sang along.",
  "library during exams": "Studying in the old university library during finals week, dusty books, cold coffee, rain on the tall windows.",
  "campfire in the forest": "Camping in the pine forest with my dad, the campfire crackling and smoke in our hair.",
  "leaving for a new city": "Packing my whole life into two suitcases to move to a new city for my first real job, scared and excited.",
};

// ctx: { perfumes, fragrancesDoc, vocab, embeddings }. memoryReadings: from readMemories().
export function runSuite(ctx, memoryReadings = null) {
  const out = { quiz: {}, memory: {}, music: {} };
  for (const [name, answers] of Object.entries(QUIZ_CASES)) out.quiz[name] = findMatches(ctx.perfumes, answers).map(m => m.perfume.id);
  if (memoryReadings) {
    const eng = createAppEngine(ctx);
    for (const [name, a] of Object.entries(memoryReadings)) out.memory[name] = eng.recommend("memory", a, {}).picks.map(p => p.id);
  }
  const catalog = createMemoryCatalog({ fragrancesDoc: ctx.fragrancesDoc, vocab: ctx.vocab });
  for (const s of readJSON(join(ROOT, "data/song-profiles.json")).profiles) {
    out.music[`${s.artist}, ${s.title}`] = (matchSong(catalog, { song: s.reading })?.picks || []).map(p => p.id);
  }
  return out;
}

// The on-device readings of the memory cases (needs the local embedding model). They do
// not depend on the catalog, so one set serves both runs.
export async function readMemories(anchors) {
  const { analyzeMemory } = await import("../../js/analyze-memory.js");
  const out = {};
  for (const [name, text] of Object.entries(MEMORY_CASES)) out[name] = await analyzeMemory(text, anchors);
  return out;
}

// How often each perfume is a top-three pick, per kind of input.
export function concentration(run) {
  const out = {};
  for (const [kind, cases] of Object.entries(run)) {
    const n = Object.keys(cases).length;
    const counts = {};
    for (const ids of Object.values(cases)) for (const id of ids) counts[id] = (counts[id] || 0) + 1;
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    out[kind] = { inputs: n, distinct: top.length, top: top.slice(0, 3) };
  }
  return out;
}

// Flags: a new perfume picked for more than a quarter of one kind's inputs; a perfume
// that rises to half or more; a kind that loses variety; and inputs whose picks changed
// although no new perfume entered them.
export function compareRuns(before, after, newIds = []) {
  const fresh = new Set(newIds);
  const changes = [], flags = [];
  const cb = concentration(before), ca = concentration(after);
  for (const kind of Object.keys(after)) {
    for (const [name, ids] of Object.entries(after[kind])) {
      const old = before[kind]?.[name] || [];
      if (JSON.stringify(old) === JSON.stringify(ids)) continue;
      const entered = ids.filter(id => fresh.has(id));
      changes.push({ kind, name, before: old, after: ids, entered });
      if (!entered.length) flags.push(`${kind} "${name}": picks changed with no new perfume among them (${old.join(", ")} -> ${ids.join(", ")})`);
    }
    const n = ca[kind].inputs;
    if (!n) continue;
    const tally = run => { const t = {}; for (const ids of Object.values(run[kind] || {})) for (const id of ids) t[id] = (t[id] || 0) + 1; return t; };
    const counts = tally(after), was = tally(before);
    for (const [id, c] of Object.entries(counts)) {
      if (fresh.has(id) && c / n > .25) flags.push(`new perfume ${id} is a pick for ${c} of ${n} ${kind} inputs: check it is not generic`);
      else if (c / n >= .5 && c > (was[id] || 0)) flags.push(`${id} is now a pick for ${c} of ${n} ${kind} inputs (was ${was[id] || 0})`);
    }
    if (ca[kind].distinct < (cb[kind]?.distinct ?? 0)) flags.push(`${kind}: variety fell from ${cb[kind].distinct} to ${ca[kind].distinct} distinct picks`);
  }
  return { changes, flags, before: cb, after: ca };
}

// Proof each new perfume can be recommended: the engine keeps it, it has an embedding,
// a memory or song that describes it exactly finds it, and quiz answers that describe it
// rank it near the top.
export function eligibility(ids, ctx) {
  const eng = createAppEngine(ctx);
  const cat = eng.catalog;
  const groups = ctx.vocab.requiredGroups;
  return ids.map(id => {
    const it = cat.byId.get(id);
    const vector = ctx.embeddings?.vectors?.[id] ?? null;
    const row = { id, inCatalog: !!it, engineEligible: !!it && it.status !== "pending", embedding: Array.isArray(vector) && vector.length === ctx.embeddings.dims };
    if (row.engineEligible) {
      for (const kind of ["memory", "song"]) {
        const target = {
          kind,
          groups: Object.fromEntries(groups.map(g => [g, it.profile[g]])),
          confidence: { ...Object.fromEntries(["emotional", "atmospheric", "sensory", "textural", "narrative", "olfactory"].map(g => [g, 1])), semantic: 1 },
          vector, vectorModel: vector ? ctx.embeddings.model : null,
        };
        const ranked = scoreCatalog(target, cat).scored.map(s => s.id);
        row[`${kind}Rank`] = ranked.indexOf(id) + 1 || null;
      }
    }
    const p = ctx.perfumes.find(x => x.id === id);
    if (p) {
      const answers = { styles: p.styles.slice(0, 2), vibe: p.vibes[0], occasion: p.occasions[0], season: p.seasons[0], strength: p.strength, budget: p.price, likes: [], dislikes: [] };
      const scores = ctx.perfumes.map(q => scorePerfume(q, answers).score);
      const mine = scorePerfume(p, answers).score;
      row.quizScore = mine;
      row.quizRank = 1 + scores.filter(s => s > mine).length;
    }
    row.ok = row.engineEligible && row.embedding && row.memoryRank <= 3 && row.songRank <= 3 && row.quizRank <= 10;
    return row;
  });
}
