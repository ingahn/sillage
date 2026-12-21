// Live check for the gentler Memory Finder (docs/ROADMAP.md, P1.4): the ten memories from
// Nadia's brief, plus one empty input. Calls the real API: 11 requests, billed. Not part of
// `npm test`. Run only when asked:
//   node --test tests/live/short-memories.live.mjs
// SILLAGE_LIVE_PRINT=1 prints each reading, its confidence level and its three picks.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { analyzeMemory, makeClient } from "../../server/memory-analysis/analyze.js";
import { createMemoryCatalog, matchMemory } from "../../js/memory-match.js";
import { readingConfidence } from "../../js/memory-analysis-schema.js";

const client = makeClient(process.env);
const data = p => JSON.parse(fs.readFileSync(new URL(`../../data/${p}`, import.meta.url), "utf8"));
const perfumesDoc = data("perfumes.json");
const catalog = createMemoryCatalog({ fragrancesDoc: data("fragrances.json"), vocab: data("vocabulary.v1.json"), perfumes: Array.isArray(perfumesDoc) ? perfumesDoc : perfumesDoc.perfumes });
const opts = { timeout: 180_000 };

const MEMORIES = [
  "My dad's old leather jacket.",
  "The last day of summer.",
  "My grandmother's kitchen.",
  "Getting ready with my friends before going out.",
  "The bus ride home on a rainy day after ending my situationship.",
  "The bus ride home on a rainy day after telling someone I loved them.",
  "The bus ride home on a rainy day after quitting a job that made me miserable.",
  "Dancing with someone in their kitchen at midnight.",
  "A smell that reminds me of being a kid.",
  "Walking through Kyoto in the spring.",
];

const readings = new Map();

test("every memory from the brief is read and matched, with no question first", opts, async () => {
  const results = await Promise.all(MEMORIES.map(async m => [m, (await analyzeMemory(m, { client })).analysis]));
  const failures = [];
  for (const [memory, a] of results) {
    readings.set(memory, a);
    if (a.status !== "analyzed") { failures.push(`${memory}: ${a.status} (${a.status_reason})`); continue; }
    const m = matchMemory(catalog, a);
    if (m.picks.length !== 3 || new Set(m.picks.map(p => p.id)).size !== 3) failures.push(`${memory}: ${m.picks.length} picks`);
    if (process.env.SILLAGE_LIVE_PRINT) console.log(JSON.stringify({
      memory, level: readingConfidence(a), reading: a.reading,
      feelings: [a.primary_emotion, ...a.secondary_emotions].map(e => `${e.emotion} ${e.basis} ${e.confidence}`).join(", "),
      event: a.central_event.summary, open: a.open_interpretations.map(o => o.interpretation),
      picks: m.picks.map(p => `${catalog.byId.get(p.id).name} ${p.percent}%`),
    }, null, 1));
  }
  assert.deepEqual(failures, []);
});

test("the same rainy bus ride reads differently by what happened", opts, () => {
  const ride = "The bus ride home on a rainy day after ";
  const [ended, loved, quit] = ["ending my situationship.", "telling someone I loved them.", "quitting a job that made me miserable."].map(e => readings.get(ride + e));
  assert.ok(ended && loved && quit, "the first test did not finish");
  assert.ok(["melancholy", "longing", "solitude"].includes(ended.primary_emotion.emotion), ended.primary_emotion.emotion);
  assert.ok(["romance", "joy", "longing", "confidence"].includes(loved.primary_emotion.emotion), loved.primary_emotion.emotion);
  assert.notEqual(quit.primary_emotion.emotion, "melancholy", "the misery belongs to the job");
  assert.equal(new Set([ended, loved, quit].map(a => a.primary_emotion.emotion)).size, 3);
});

test("short memories do not get invented facts", opts, () => {
  const jacket = readings.get("My dad's old leather jacket.");
  assert.ok(jacket, "the first test did not finish");
  // Whether the father has died or is far away is not said: it may only be an open reading
  assert.ok(!/(died|passed|death|funeral|grave)/i.test(`${jacket.central_event.summary} ${jacket.reading}`), jacket.reading);
});

test("text with nothing to interpret still asks for more", opts, async () => {
  const a = (await analyzeMemory("a memory", { client })).analysis;
  assert.ok(["too_vague", "not_a_memory"].includes(a.status), a.status);
});
