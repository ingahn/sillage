// Describe a memory: Claude reads first; the on-device reader steps in only on server or
// network trouble, never guesses, and the memory's own words are never stored.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { canFallBack, judgeLocalReading, localReaderSupported } from "../js/memory-fallback.js";
import { requestAnalysis, MemoryError } from "../js/memory-client.js";
import { analyzeMemory } from "../js/analyze-memory.js";
import { createAppEngine } from "../js/engine/app-adapter.js";

const J = f => JSON.parse(fs.readFileSync(new URL(`../data/${f}`, import.meta.url)));
const BUS = "The ride back home on the bus on a rainy day after you just ended it with your situationship.";

test("server and network trouble falls back; fixable input and refusals do not", async () => {
  for (const code of ["offline", "timeout", "unavailable", "busy", "rate_limited", "internal", "analysis_failed", "invalid_output", "incomplete"])
    assert.equal(canFallBack(new MemoryError(code, "x", true)), true, code);
  for (const code of ["too_short", "too_long", "invalid_input", "declined", "method_not_allowed"])
    assert.equal(canFallBack(new MemoryError(code, "x", false)), false, code);
  assert.equal(canFallBack(null), false);

  // Static hosting with no memory server: an HTML 404 page
  const html = async () => new Response("<!doctype html>Not found", { status: 404, headers: { "content-type": "text/html" } });
  await assert.rejects(requestAnalysis(BUS, { url: "/api/analyze-memory", fetchImpl: html }), e => canFallBack(e));
  // No network at all
  const down = async () => { throw new TypeError("Failed to fetch"); };
  await assert.rejects(requestAnalysis(BUS, { url: "/api/analyze-memory", fetchImpl: down }), e => e.code === "offline" && canFallBack(e));
  // The server says the memory is too long: the visitor fixes it, no second reader
  const long = async () => Response.json({ error: { code: "too_long", message: "Too long", retryable: false } }, { status: 413 });
  await assert.rejects(requestAnalysis(BUS, { url: "/api/analyze-memory", fetchImpl: long }), e => e.code === "too_long" && !canFallBack(e));
});

test("a local reading without the semantic model never matches on keywords alone", async () => {
  const a = await analyzeMemory(BUS, J("semantic-anchors.json").anchors, { useModel: false });
  assert.deepEqual(judgeLocalReading(a), { ok: false, reason: "no_model" });
  assert.equal(localReaderSupported({}), false);
  assert.equal(localReaderSupported({ WebAssembly: {}, fetch() {} }), true);
});

test("a local reading with the model matches through the shared engine, or asks for more", { timeout: 120000 }, async () => {
  const anchors = J("semantic-anchors.json").anchors;
  const vague = await analyzeMemory("rain bus", anchors);
  assert.equal(judgeLocalReading(vague).ok, false);

  const a = await analyzeMemory(BUS, anchors);
  assert.deepEqual(judgeLocalReading(a), { ok: true });
  const eng = createAppEngine({ perfumes: J("perfumes.json"), fragrancesDoc: J("fragrances.json"), vocab: J("vocabulary.v1.json"), embeddings: J("scent-embeddings.json") });
  const result = eng.recommend("memory", a, {});
  assert.equal(result.engine, "sillage-engine/1");
  assert.equal(result.picks.length, 3);
  const ids = new Set(J("perfumes.json").map(p => p.id));
  result.picks.forEach(p => assert.ok(ids.has(p.id), p.id));
});

test("the memory's own words are never stored or logged", async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
  // An older run that stored the text is scrubbed when the log loads
  store.set("sillage-match-log", JSON.stringify([{ id: "memory-old", kind: "memory", input: BUS, picks: [], feedback: [] }]));
  const logged = [];
  const orig = { log: console.log, group: console.groupCollapsed };
  console.log = (...x) => logged.push(x); console.groupCollapsed = (...x) => logged.push(x);
  try {
    const log = await import("../js/match-log.js");
    const analysis = { input: BUS, primaryEmotions: [], secondaryEmotions: [], contradictions: [], intensity: .5, missing: [], profile: {} };
    log.logRun("memory", analysis, { weights: {}, candidates: [], picks: [{ role: "closest", id: "x", final: .5, notes: [] }] });
    const raw = store.get("sillage-match-log");
    assert.ok(!raw.includes("situationship"), "memory text stored");
    assert.equal(JSON.parse(raw).length, 2);
    assert.equal(logged.length, 0, "console output outside the dev server");
  } finally {
    console.log = orig.log; console.groupCollapsed = orig.group;
    delete globalThis.localStorage;
  }
});

test("the fallback loads only after Claude fails, and the server answers before the browser gives up", () => {
  const app = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
  assert.ok(!/^import .*(analyze-memory|embedder)/m.test(app), "on-device reader imported up front");
  const find = app.slice(app.indexOf("async function findMemoryScent"), app.indexOf("async function readMemoryLocally"));
  assert.ok(find.includes("requestAnalysis(memory)") && !find.includes("loadLocalEngine") && !find.includes("analyze-memory"));
  assert.ok(find.indexOf("canFallBack(err)") < find.indexOf("readMemoryLocally("));
  const local = app.slice(app.indexOf("async function readMemoryLocally"));
  assert.ok(local.includes("judgeLocalReading(analysis)") && local.includes('analysis.reader = "local"'));

  const server = fs.readFileSync(new URL("../server/memory-analysis/analyze.js", import.meta.url), "utf8");
  const client = fs.readFileSync(new URL("../js/memory-client.js", import.meta.url), "utf8");
  const t = Number(server.match(/timeout: ([\d_]+)/)[1].replace(/_/g, "")), r = Number(server.match(/maxRetries: (\d+)/)[1]);
  const c = Number(client.match(/timeoutMs = ([\d_]+)/)[1].replace(/_/g, ""));
  assert.ok(t * (r + 1) < c, `server worst case ${t * (r + 1)} ms vs browser ${c} ms`);
});

test("the bus memories: each event is found and the feeling of the moment leads", { timeout: 120000 }, async () => {
  const anchors = J("semantic-anchors.json").anchors;
  const ride = "The ride back home on the bus on a rainy day after ";
  const love = await analyzeMemory(ride + "finally telling someone I loved them.", anchors);
  assert.equal(love.centralEvent?.label, "telling someone you love them");
  assert.ok(["romance", "joy"].includes(love.primaryEmotions[0].emotion), love.primaryEmotions[0].emotion);

  const job = await analyzeMemory(ride + "leaving a job that made me miserable.", anchors);
  assert.equal(job.centralEvent?.label, "leaving a job");
  assert.notEqual(job.primaryEmotions[0].emotion, "melancholy", "the misery belongs to the job, not the ride home");
  assert.ok(job.inferred.some(x => x.kind === "described" && x.detail === "miserable"));

  const breakup = await analyzeMemory(ride + "you just ended it with your situationship.", anchors);
  assert.equal(breakup.centralEvent?.label, "the end of a relationship");
  assert.equal(breakup.primaryEmotions[0].emotion, "melancholy");
  for (const a of [love, job, breakup]) assert.deepEqual(judgeLocalReading(a), { ok: true });
});

test("a feeling about the moment still counts in full", { timeout: 120000 }, async () => {
  const a = await analyzeMemory("The ride back home on the bus on a rainy day. I was miserable and kept crying the whole way.", J("semantic-anchors.json").anchors);
  assert.equal(a.primaryEmotions[0].emotion, "melancholy");
});

test("the gate turns away a local reading with no center", () => {
  const base = { profile: { vector: [1] }, ambiguous: false, centralEvent: null, explicit: [{ kind: "feeling" }], inferred: [] };
  const after = "the ride home after the thing that happened";
  assert.deepEqual(judgeLocalReading({ ...base, input: after }), { ok: false, reason: "no_center" });
  assert.deepEqual(judgeLocalReading({ ...base, input: "the bus home", inferred: [{ kind: "described" }] }), { ok: false, reason: "no_center" });
  assert.deepEqual(judgeLocalReading({ ...base, input: after, explicit: [{ kind: "feeling" }, { kind: "feeling" }] }), { ok: true });
  assert.deepEqual(judgeLocalReading({ ...base, input: after, centralEvent: { label: "a trip" } }), { ok: true });
  // A scene or a mood with nothing that happened is fine
  assert.deepEqual(judgeLocalReading({ ...base, input: "sitting on the beach at sunset watching the waves" }), { ok: true });
});

test("the on-device reader accepts short but specific memories and still asks on empty ones", { timeout: 120000 }, async () => {
  const anchors = J("semantic-anchors.json").anchors;
  for (const text of ["My dad's old leather jacket.", "Her perfume on my pillow.", "My grandmother's kitchen.", "The last day of summer."]) {
    const a = await analyzeMemory(text, anchors);
    assert.deepEqual(judgeLocalReading(a), { ok: true }, text);
  }
  const jacket = await analyzeMemory("My dad's old leather jacket that still smells like him.", anchors);
  assert.equal(jacket.centralEvent?.label, "a keepsake");
  const voicemail = await analyzeMemory("The last voicemail from my grandmother.", anchors);
  assert.equal(voicemail.centralEvent?.label, "a loss");
  assert.equal(judgeLocalReading(await analyzeMemory("rain bus", anchors)).ok, false);
});
