// Prints the matches for a fixed set of inputs, for a person to judge. Free: it uses the
// on-device memory reader and the song library, never Claude.
//   node scripts/evaluate-matches.mjs
// Passing tests say the code works; this says what visitors would actually be shown.
// See docs/VERIFICATION.md for how to read the output.
import fs from "node:fs";
import { analyzeMemory } from "../js/analyze-memory.js";
import { createAppEngine } from "../js/engine/app-adapter.js";
import { judgeLocalReading } from "../js/memory-fallback.js";
import { createMemoryCatalog } from "../js/memory-match.js";
import { matchSong } from "../js/song-match.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const perfumes = J("perfumes.json"), byId = new Map(perfumes.map(p => [p.id, p]));
const fragrancesDoc = J("fragrances.json"), vocab = J("vocabulary.v1.json");
const line = id => { const q = byId.get(id); return `${q.brand} ${q.name} [${(q.notes || []).slice(0, 5).join(", ")}]`; };

export const MEMORIES = {
  situationship: "The ride back home on the bus on a rainy day after you just ended it with your situationship.",
  love: "The ride back home on the bus on a rainy day after finally telling someone I loved them.",
  job: "The ride back home on the bus on a rainy day after leaving a job that made me miserable.",
};

console.log("# Describe a memory, on-device fallback reader\n");
const eng = createAppEngine({ perfumes, fragrancesDoc, vocab, embeddings: J("scent-embeddings.json") });
const anchors = J("semantic-anchors.json").anchors;
const memPicks = {};
for (const [k, text] of Object.entries(MEMORIES)) {
  const a = await analyzeMemory(text, anchors);
  const verdict = judgeLocalReading(a);
  console.log(`## ${k}: ${text}`);
  console.log(`reading: event ${a.centralEvent?.label || "not found"}; feels ${a.primaryEmotions.map(e => `${e.emotion} ${e.score}`).join(", ")}; gate ${verdict.ok ? "passes" : verdict.reason}`);
  const r = eng.recommend("memory", a, {});
  memPicks[k] = r.picks.map(p => p.id);
  r.picks.forEach(p => console.log(`  ${p.role}: ${line(p.id)}`));
  console.log("");
}
const shared = (a, b, picks) => picks[a].filter(x => picks[b].includes(x)).length;
console.log(`shared picks: situationship/love ${shared("situationship", "love", memPicks)}, situationship/job ${shared("situationship", "job", memPicks)}, love/job ${shared("love", "job", memPicks)}\n`);

console.log("# Music match, song library (unreviewed drafts)\n");
const catalog = createMemoryCatalog({ fragrancesDoc, vocab });
const songs = J("song-profiles.json").profiles, songPicks = {};
for (const s of songs) {
  const r = matchSong(catalog, { song: s.reading });
  songPicks[s.title] = r.picks.map(p => p.id);
  const emo = (s.reading.target?.emotions || []).slice().sort((a, b) => b.weight - a.weight).slice(0, 3).map(e => e.dimension).join(", ");
  console.log(`## ${s.artist}, ${s.title} (${emo})`);
  r.picks.forEach(p => console.log(`  ${p.role}: ${line(p.id)}`));
}
const byArtist = {};
songs.forEach(s => (byArtist[s.artist] ||= []).push(s.title));
console.log("");
for (const [artist, titles] of Object.entries(byArtist)) {
  const pairs = [];
  for (let i = 0; i < titles.length; i++) for (let j = i + 1; j < titles.length; j++) pairs.push(`${titles[i]}/${titles[j]} ${shared(titles[i], titles[j], songPicks)}`);
  console.log(`same artist, shared picks (${artist}): ${pairs.join("; ")}`);
}
const all = Object.values(songPicks).flat();
console.log(`distinct perfumes across ${songs.length} songs: ${new Set(all).size} of ${all.length}`);
